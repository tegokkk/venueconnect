import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, readdir, lstat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ListObjectsV2Command } from '@aws-sdk/client-s3';

const keyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function snapshotPrivateStorage({ storage, keys, referencedKeys, directory }) {
  if (new Set(keys).size !== keys.length || keys.some((key) => !keyPattern.test(key))) throw new Error('Unexpected private storage key');
  const available = new Set(keys);
  if (referencedKeys.some((key) => !available.has(key))) throw new Error('A database-referenced document is missing from storage');
  await mkdir(directory, { mode: 0o700 });
  const files = [];
  for (const key of [...keys].sort()) {
    const bytes = await storage.read(key);
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw new Error('Private storage contains an invalid file size');
    await writeFile(path.join(directory, key), bytes, { flag: 'wx', mode: 0o600 });
    files.push({ key, size: bytes.length, sha256: digest(bytes) });
  }
  const manifest = { format: 'venueconnect-private-backup-v1', createdAt: new Date().toISOString(), files,
    referencedKeys: [...new Set(referencedKeys)].sort() };
  await writeFile(path.join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 });
  return manifest;
}

export async function verifyPrivateSnapshot(directory) {
  const manifestFile = path.join(directory, 'manifest.json');
  const info = await lstat(manifestFile);
  if (!info.isFile() || info.isSymbolicLink() || info.size > 16 * 1024 * 1024) throw new Error('Invalid snapshot manifest');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  if (manifest.format !== 'venueconnect-private-backup-v1' || !Array.isArray(manifest.files) || !Array.isArray(manifest.referencedKeys)) throw new Error('Invalid snapshot format');
  const keys = manifest.files.map((file) => file.key);
  if (new Set(keys).size !== keys.length || keys.some((key) => !keyPattern.test(key))) throw new Error('Invalid snapshot keys');
  if ((await readdir(directory)).sort().join('|') !== [...keys, 'manifest.json'].sort().join('|')) throw new Error('Unexpected snapshot contents');
  for (const file of manifest.files) {
    const filePath = path.join(directory, file.key);
    const fileInfo = await lstat(filePath);
    if (!fileInfo.isFile() || fileInfo.isSymbolicLink() || fileInfo.size !== file.size || fileInfo.size < 1 || fileInfo.size > 5 * 1024 * 1024) throw new Error('Invalid snapshot file');
    if (digest(await readFile(filePath)) !== file.sha256) throw new Error('Snapshot checksum mismatch');
  }
  if (manifest.referencedKeys.some((key) => !keys.includes(key))) throw new Error('Missing referenced snapshot file');
  return manifest;
}

async function main() {
  const [action, directory] = process.argv.slice(2);
  if (!directory || !['create', 'verify', 'restore'].includes(action)) throw new Error('Usage: private-storage-backup.mjs create|verify|restore DIRECTORY');
  if (action === 'verify') {
    const result = await verifyPrivateSnapshot(directory);
    console.log(`PRIVATE_BACKUP_VERIFIED files=${result.files.length}`);
    return;
  }
  // Optional dedicated backup credentials keep ListBucket off the application role.
  if (process.env.BACKUP_AWS_ACCESS_KEY_ID || process.env.BACKUP_AWS_SECRET_ACCESS_KEY) {
    if (!process.env.BACKUP_AWS_ACCESS_KEY_ID || !process.env.BACKUP_AWS_SECRET_ACCESS_KEY) throw new Error('Incomplete backup credentials');
    process.env.AWS_ACCESS_KEY_ID = process.env.BACKUP_AWS_ACCESS_KEY_ID;
    process.env.AWS_SECRET_ACCESS_KEY = process.env.BACKUP_AWS_SECRET_ACCESS_KEY;
    if (process.env.BACKUP_AWS_SESSION_TOKEN) process.env.AWS_SESSION_TOKEN = process.env.BACKUP_AWS_SESSION_TOKEN;
    else delete process.env.AWS_SESSION_TOKEN;
  }
  const { createStorageProvider } = await import('../src/server/storage/storage-provider.js');
  const storage = createStorageProvider();
  if (!storage.client) throw new Error('Production backup requires an S3 provider');
  if (action === 'restore') {
    if (!process.env.RESTORE_S3_BUCKET || storage.bucket === process.env.RESTORE_S3_BUCKET) throw new Error('Set a separate RESTORE_S3_BUCKET');
    const { S3StorageProvider } = await import('../src/server/storage/storage-provider.js');
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    const target = new S3StorageProvider({ bucket: process.env.RESTORE_S3_BUCKET });
    const contents = await target.client.send(new ListObjectsV2Command({ Bucket: target.bucket, MaxKeys: 1 }));
    if (contents.KeyCount > 0 || contents.Contents?.length) throw new Error('Recovery bucket must be empty');
    const manifest = await verifyPrivateSnapshot(directory);
    for (const file of manifest.files) {
      await target.client.send(new PutObjectCommand({ Bucket: target.bucket, Key: target.objectKey(file.key),
        Body: await readFile(path.join(directory, file.key)), ContentType: 'application/octet-stream', ServerSideEncryption: process.env.STORAGE_S3_SSE || 'AES256' }));
      if (digest(await target.read(file.key)) !== file.sha256) throw new Error('Restored object checksum mismatch');
    }
    console.log(`PRIVATE_BACKUP_RESTORED files=${manifest.files.length}`);
    return;
  }
  const { prisma } = await import('../src/server/db/prisma.js');
  try {
    const [documents, payments, identities] = await Promise.all([
      prisma.bookingDocument.findMany({ select: { storageKey: true } }),
      prisma.payment.findMany({ where: { proofStorageKey: { not: null } }, select: { proofStorageKey: true } }),
      prisma.identityVerification.findMany({ select: { storageKey: true } })
    ]);
    const referencedKeys = [...documents.map((r) => r.storageKey), ...payments.map((r) => r.proofStorageKey), ...identities.map((r) => r.storageKey)];
    const keys = [];
    let token;
    do {
      const response = await storage.client.send(new ListObjectsV2Command({ Bucket: storage.bucket, Prefix: 'private-documents/', ContinuationToken: token }));
      for (const item of response.Contents || []) keys.push(item.Key.slice('private-documents/'.length));
      token = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (token);
    const result = await snapshotPrivateStorage({ storage, keys, referencedKeys, directory });
    await verifyPrivateSnapshot(directory);
    console.log(`PRIVATE_BACKUP_CREATED files=${result.files.length} referenced=${new Set(referencedKeys).size}`);
  } finally { await prisma.$disconnect(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error('PRIVATE_BACKUP_FAILED: check configuration, access and document consistency'); process.exitCode = 1; });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { validateIdentitySubmission, validateIdentityContent } from '../src/server/validations/identity.validation.js';
import { getServiceInfo } from '../src/server/config/service-info.js';
import { validateProductionEnvironment } from '../scripts/validate-production-env.mjs';
import { readIdentityMultipart } from '../src/lib/bounded-multipart.js';
import { snapshotPrivateStorage, verifyPrivateSnapshot } from '../scripts/private-storage-backup.mjs';
import { transformBackup } from '../scripts/backup-envelope.mjs';

test('identity validation accepts applicant identities and rejects operator categories, lookalike domains and forged content', () => {
  const file = new File(['%PDF-1.4\n%%EOF'], 'KTM.pdf', { type: 'application/pdf' });
  assert.equal(validateIdentitySubmission('MAHASISWA', 'student@students.polinela.ac.id', file).fileName, 'ktm.pdf');
  assert.equal(validateIdentitySubmission('DOSEN_PEGAWAI', 'staff@polinela.ac.id', file).mimeType, 'application/pdf');
  assert.equal(validateIdentitySubmission('UMUM', 'public@example.org', file).fileName, 'identitas-umum.pdf');
  for (const category of ['ADMIN', 'PAYMENT_VERIFIER']) assert.throws(() => validateIdentitySubmission(category, 'staff@polinela.ac.id', file));
  for (const email of ['student@polinela.ac.id.attacker.org', 'polinela.ac.id@example.org']) assert.throws(() => validateIdentitySubmission('MAHASISWA', email, file));
  assert.throws(() => validateIdentityContent(Buffer.from('fake PDF document'), 'application/pdf'));
});

test('production public rental and identity collection stay closed until approved information is complete', () => {
  assert.equal(getServiceInfo({ NODE_ENV: 'production', PUBLIC_RENTAL_OPEN: 'true' }).rentalOpen, false);
  assert.equal(getServiceInfo({ NODE_ENV: 'production' }).identityOpen, false);
  const complete = { NODE_ENV: 'production', PUBLIC_RENTAL_OPEN: 'true', SERVICE_CONTACT_EMAIL: 'desk@example.org', SERVICE_HOURS: 'Test hours',
    PAYMENT_BANK_NAME: 'Test bank', PAYMENT_ACCOUNT_NAME: 'Test institution', PAYMENT_ACCOUNT_NUMBER: '1234567890',
    SERVICE_CANCELLATION_POLICY: 'Test cancellation', SERVICE_REFUND_POLICY: 'Test refund', SERVICE_DATA_RETENTION_POLICY: 'Test retention', SERVICE_POLICY_REFERENCE: 'TEST-ONLY' };
  assert.equal(getServiceInfo(complete).rentalOpen, true);
  assert.equal(getServiceInfo(complete).identityOpen, true);
  assert.equal(getServiceInfo({ ...complete, SERVICE_REFUND_POLICY: '' }).rentalOpen, false);
  assert.equal(getServiceInfo({ ...complete, PUBLIC_RENTAL_OPEN: 'false' }).rentalOpen, false);
  assert.equal(getServiceInfo({ NODE_ENV: 'development' }).rentalOpen, true);
});

test('production startup refuses missing secrets and incompatible storage without printing values', () => {
  assert.throws(() => validateProductionEnvironment({ NODE_ENV: 'production', STORAGE_PROVIDER: 'local' }), /STORAGE_PROVIDER/);
  const env = { NODE_ENV: 'production', BETTER_AUTH_SECRET: randomBytes(32).toString('hex'), JOB_SECRET: randomBytes(32).toString('hex'),
    DATABASE_URL: 'postgresql://test:secret@postgres/test', BETTER_AUTH_URL: 'https://venue.example.org', SMTP_HOST: 'smtp.example.org',
    SMTP_USER: 'test', SMTP_PASSWORD: 'test', SMTP_FROM: 'test@example.org', STORAGE_PROVIDER: 's3', STORAGE_S3_BUCKET: 'test-private', STORAGE_S3_REGION: 'test-region' };
  assert.doesNotThrow(() => validateProductionEnvironment(env));
  assert.throws(() => validateProductionEnvironment({ ...env, PUBLIC_RENTAL_OPEN: 'true' }), /public service/);
  assert.throws(() => validateProductionEnvironment({ ...env, BETTER_AUTH_URL: 'http://localhost:3000' }), /BETTER_AUTH_URL/);
});

test('multipart parsing rejects duplicates and enforces actual byte limit without Content-Length', async () => {
  const body = new FormData();
  body.append('category', 'MAHASISWA');
  body.append('file', new File(['%PDF-1.4\n%%EOF'], 'ktm.pdf', { type: 'application/pdf' }));
  const request = new Request('http://localhost/identity', { method: 'POST', body });
  assert.equal((await readIdentityMultipart(request)).category, 'MAHASISWA');
  body.append('file', new File(['%PDF-1.4\n%%EOF'], 'second.pdf', { type: 'application/pdf' }));
  await assert.rejects(readIdentityMultipart(new Request('http://localhost/identity', { method: 'POST', body })), /satu kategori/);
  let cancelled = false;
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(6 * 1024 * 1024)); }, cancel() { cancelled = true; } });
  await assert.rejects(readIdentityMultipart(new Request('http://localhost/identity', { method: 'POST', body: stream, duplex: 'half', headers: { 'content-type': 'multipart/form-data; boundary=test' } })), /maksimal/);
  assert.equal(cancelled, true);
});

async function tempDirectory(action) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'venueconnect-readiness-'));
  try { await action(directory); }
  finally {
    const target = path.resolve(directory);
    assert.ok(target.startsWith(path.join(path.resolve(os.tmpdir()), 'venueconnect-readiness-')));
    await rm(target, { recursive: true, force: true });
  }
}

test('private backup fails on missing referenced documents and detects file tampering', () => tempDirectory(async (directory) => {
  const key = randomUUID();
  const storage = { read: async () => Buffer.from('%PDF-1.4\n%%EOF') };
  await assert.rejects(snapshotPrivateStorage({ storage, keys: [], referencedKeys: [key], directory: path.join(directory, 'missing') }), /missing/);
  const snapshot = path.join(directory, 'snapshot');
  await snapshotPrivateStorage({ storage, keys: [key], referencedKeys: [key], directory: snapshot });
  assert.equal((await verifyPrivateSnapshot(snapshot)).files.length, 1);
  await writeFile(path.join(snapshot, key), Buffer.from('%PDF-1.5\n%%EOF'));
  await assert.rejects(verifyPrivateSnapshot(snapshot), /checksum/);
}));

test('encrypted backup restores exact bytes, rejects overwrite and never publishes tampered plaintext', () => tempDirectory(async (directory) => {
  const source = path.join(directory, 'source');
  const encrypted = path.join(directory, 'archive.vcbk');
  const restored = path.join(directory, 'restored');
  const key = randomBytes(32).toString('hex');
  const bytes = randomBytes(512 * 1024);
  await writeFile(source, bytes);
  await transformBackup('encrypt', source, encrypted, key);
  await transformBackup('decrypt', encrypted, restored, key);
  assert.deepEqual(await readFile(restored), bytes);
  await assert.rejects(transformBackup('decrypt', encrypted, restored, key));
  const damaged = await readFile(encrypted);
  damaged[40] ^= 1;
  await writeFile(encrypted, damaged);
  await assert.rejects(transformBackup('decrypt', encrypted, path.join(directory, 'tampered'), key));
  assert.equal((await readdir(directory)).some((name) => /tampered|partial/.test(name)), false);
}));

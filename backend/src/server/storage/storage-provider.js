import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const STORAGE_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class StorageProvider {
  async upload(_content) {
    throw new Error('StorageProvider.upload must be implemented');
  }

  async read(_key) {
    throw new Error('StorageProvider.read must be implemented');
  }

  async delete(_key) {
    throw new Error('StorageProvider.delete must be implemented');
  }

  async getSignedUrl(_key) {
    throw new Error('This storage provider does not support signed URLs');
  }
}

export class LocalStorageProvider extends StorageProvider {
  constructor(rootPath = process.env.STORAGE_LOCAL_PATH || './storage/private') {
    super();
    this.rootPath = path.resolve(/* turbopackIgnore: true */ process.cwd(), rootPath);
  }

  resolveKey(key) {
    if (typeof key !== 'string' || !STORAGE_KEY_PATTERN.test(key)) {
      throw new TypeError('Invalid private storage key');
    }
    return path.join(this.rootPath, key);
  }

  async upload(content) {
    if (!Buffer.isBuffer(content)) throw new TypeError('Storage content must be a Buffer');
    await mkdir(this.rootPath, { recursive: true, mode: 0o700 });
    const key = randomUUID();
    await writeFile(this.resolveKey(key), content, { flag: 'wx', mode: 0o600 });
    return key;
  }

  async read(key) {
    return readFile(this.resolveKey(key));
  }

  async delete(key) {
    await rm(this.resolveKey(key), { force: true });
  }

  async getSignedUrl() {
    throw new Error('Local storage has no signed URLs; serve files through an authenticated ownership-checked route');
  }
}

export class S3StorageProvider extends StorageProvider {
  constructor({ bucket = process.env.STORAGE_S3_BUCKET, region = process.env.STORAGE_S3_REGION,
    endpoint = process.env.STORAGE_S3_ENDPOINT } = {}) {
    super();
    if (!bucket || !region) throw new Error('Private S3 storage requires a bucket and region');
    if (endpoint && !/^https:\/\//i.test(endpoint)) {
      throw new Error('Private S3 storage endpoint must use HTTPS');
    }
    this.bucket = bucket;
    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: process.env.STORAGE_S3_PATH_STYLE === 'true' } : {})
    });
  }

  objectKey(key) {
    if (typeof key !== 'string' || !STORAGE_KEY_PATTERN.test(key)) {
      throw new TypeError('Invalid private storage key');
    }
    return `private-documents/${key}`;
  }

  async upload(content) {
    if (!Buffer.isBuffer(content)) throw new TypeError('Storage content must be a Buffer');
    const key = randomUUID();
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: this.objectKey(key),
      Body: content,
      ContentType: 'application/octet-stream',
      ServerSideEncryption: process.env.STORAGE_S3_SSE || 'AES256'
    }));
    return key;
  }

  async read(key) {
    const response = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.objectKey(key) }));
    if (!response.Body) throw new Error('Private document is empty');
    return Buffer.from(await response.Body.transformToByteArray());
  }

  async delete(key) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.objectKey(key) }));
  }
}

export function createStorageProvider() {
  const provider = process.env.STORAGE_PROVIDER || 'local';
  if (provider === 's3') return new S3StorageProvider();
  if (provider === 'local' && (process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCAL_STORAGE === 'true')) {
    return new LocalStorageProvider();
  }
  throw new Error(`Unsupported storage provider: ${provider}`);
}

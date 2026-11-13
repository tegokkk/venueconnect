import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { open, link, unlink } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';

const magic = Buffer.from('VCBK1');

export async function transformBackup(action, source, destination, hexKey) {
  if (!/^[0-9a-f]{64}$/i.test(hexKey || '')) throw new Error('BACKUP_ENCRYPTION_KEY must be a 64-character random hex value');
  if (!['encrypt', 'decrypt'].includes(action) || !source || !destination) throw new Error('Use encrypt|decrypt SOURCE DESTINATION');
  const key = Buffer.from(hexKey, 'hex');
  const partial = `${destination}.${randomBytes(8).toString('hex')}.partial`;
  let created = false;
  try {
    if (action === 'encrypt') {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(magic);
      const handle = await open(partial, 'wx', 0o600);
      created = true;
      try { await handle.write(Buffer.concat([magic, iv])); } finally { await handle.close(); }
      await pipeline(createReadStream(source), cipher, createWriteStream(partial, { flags: 'a', mode: 0o600 }));
      const append = await open(partial, 'a');
      try { await append.write(cipher.getAuthTag()); } finally { await append.close(); }
    } else {
      const handle = await open(source, 'r');
      let size, header, tag;
      try {
        size = (await handle.stat()).size;
        if (size <= 33) throw new Error('Invalid backup envelope');
        header = Buffer.alloc(17);
        tag = Buffer.alloc(16);
        await handle.read(header, 0, 17, 0);
        await handle.read(tag, 0, 16, size - 16);
      } finally { await handle.close(); }
      if (!header.subarray(0, 5).equals(magic)) throw new Error('Invalid backup envelope');
      const decipher = createDecipheriv('aes-256-gcm', key, header.subarray(5));
      decipher.setAAD(magic);
      decipher.setAuthTag(tag);
      const output = createWriteStream(partial, { flags: 'wx', mode: 0o600 });
      created = true;
      await pipeline(createReadStream(source, { start: 17, end: size - 17 }), decipher, output);
    }
    await link(partial, destination);
    await unlink(partial);
    created = false;
  } catch (error) {
    if (created) await unlink(partial).catch(() => {});
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  transformBackup(...process.argv.slice(2, 5), process.env.BACKUP_ENCRYPTION_KEY)
    .catch(() => { console.error('BACKUP_ENVELOPE_FAILED: key, authentication or output path is invalid'); process.exitCode = 1; });
}

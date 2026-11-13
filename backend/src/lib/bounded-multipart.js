import { ValidationError } from '../server/errors/index.js';

// Bound actual bytes even when Content-Length is missing or forged.
export async function readBoundedMultipart(request) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data;') || !request.body) {
    throw new ValidationError('Gunakan unggahan multipart/form-data.');
  }
  const limit = 5 * 1024 * 1024 + 64 * 1024;
  const reader = request.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw new ValidationError('Ukuran unggahan maksimal 5 MB.');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  let form;
  try {
    form = await new Response(Buffer.concat(chunks), { headers: { 'content-type': contentType } }).formData();
  } catch {
    throw new ValidationError('Format unggahan tidak valid.');
  }
  return form;
}

export async function readIdentityMultipart(request) {
  const form = await readBoundedMultipart(request);
  const entries = [...form.keys()];
  if (entries.length !== 2 || form.getAll('file').length !== 1 || form.getAll('category').length !== 1) {
    throw new ValidationError('Kirim satu kategori dan satu berkas identitas.');
  }
  return { category: form.get('category'), file: form.get('file') };
}

export async function readRegistrationMultipart(request) {
  const form = await readBoundedMultipart(request);
  const fields = ['name', 'email', 'phone', 'password', 'category', 'file'];
  if ([...form.keys()].length !== fields.length || fields.some((field) => form.getAll(field).length !== 1)) {
    throw new ValidationError('Lengkapi nama, email, nomor WhatsApp, kata sandi, kategori, dan satu berkas identitas.');
  }
  return Object.fromEntries(fields.map((field) => [field, form.get(field)]));
}

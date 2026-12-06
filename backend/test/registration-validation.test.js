import assert from 'node:assert/strict';
import test from 'node:test';
import { readRegistrationMultipart } from '../src/lib/bounded-multipart.js';
import { registrationSchema } from '../src/server/validations/registration.validation.js';
import { validateIdentitySubmission, validateIdentityContent } from '../src/server/validations/identity.validation.js';
import { identityFileError } from '../../frontend/src/lib/identity-document.mjs';

const fields = { name: 'Mahasiswa Uji', email: 'student.uji@gmail.com', phone: '081234567890', password: 'LongPassword123!', category: 'MAHASISWA' };
const document = () => new File(['%PDF-1.4\nIdentity fixture\n%%EOF'], 'ktm.pdf', { type: 'application/pdf' });
const request = (form) => new Request('http://localhost/registration', { method: 'POST', body: form });
const registration = () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append('file', document());
  return form;
};

test('registration requires WhatsApp, valid credentials and an applicant category', () => {
  assert.equal(registrationSchema.parse(fields).phone, '+6281234567890');
  for (const overrides of [{ phone: undefined }, { phone: '' }, { phone: 'invalid' }, { password: 'short' },
    { password: 'x'.repeat(129) }, { category: 'ADMIN' }, { email: 'invalid' }, { email: 'student@polinela.ac.id' },
    { email: 'user@yahoo.com' }, { userType: 'INTERNAL' }]) {
    assert.equal(registrationSchema.safeParse({ ...fields, ...overrides }).success, false);
  }
  for (const category of ['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM']) {
    assert.equal(registrationSchema.safeParse({ ...fields, category, email: 'baru@gmail.com' }).success, true);
  }
});

test('registration multipart requires exactly one file and all account fields', async () => {
  const parsed = await readRegistrationMultipart(request(registration()));
  assert.equal(parsed.category, 'MAHASISWA');
  assert.equal(parsed.file.name, 'ktm.pdf');
  for (const field of ['phone', 'file', 'category']) {
    const form = registration();
    form.delete(field);
    await assert.rejects(readRegistrationMultipart(request(form)), /Lengkapi/);
  }
  const duplicate = registration();
  duplicate.append('file', document());
  await assert.rejects(readRegistrationMultipart(request(duplicate)), /Lengkapi/);
  const injected = registration();
  injected.append('userType', 'INTERNAL');
  await assert.rejects(readRegistrationMultipart(request(injected)), /Lengkapi/);
  const noFile = registration();
  noFile.set('file', 'forged-key');
  const forged = await readRegistrationMultipart(request(noFile));
  assert.throws(() => validateIdentitySubmission(forged.category, forged.email, forged.file), /berkas identitas/);
});

test('each category requires a matching document and valid email domain', () => {
  for (const category of ['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM']) {
    assert.throws(() => validateIdentitySubmission(category, fields.email, null), /berkas identitas/);
    assert.equal(validateIdentitySubmission(category, fields.email, document()).mimeType, 'application/pdf');
  }
  for (const category of ['MAHASISWA', 'DOSEN_PEGAWAI']) {
    assert.equal(validateIdentitySubmission(category, 'existing@polinela.ac.id', document()).mimeType, 'application/pdf');
    assert.throws(() => validateIdentitySubmission(category, 'public@example.org', document()), /gmail\.com/);
  }
  assert.equal(identityFileError(document()), '');
  for (const file of [null, new File(['not a pdf'], 'fake.exe', { type: 'application/pdf' }),
    new File([], 'empty.pdf', { type: 'application/pdf' }),
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'oversize.pdf', { type: 'application/pdf' })]) {
    assert(identityFileError(file));
  }
  assert.throws(() => validateIdentityContent(Buffer.from('forged PDF content'), 'application/pdf'));
});

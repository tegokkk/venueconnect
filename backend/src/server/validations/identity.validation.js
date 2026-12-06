import { ValidationError } from '../errors/index.js';
import { validatePaymentProofFile, validatePaymentProofContent } from './payment-proof.validation.js';

export function validateIdentitySubmission(category, email, file) {
  if (!['MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM'].includes(category)) {
    throw new ValidationError('Pilih kategori mahasiswa, dosen/pegawai, atau umum.');
  }
  if (category !== 'UMUM' && (typeof email !== 'string' || !/^[^@\s]+@(?:gmail\.com|(?:[a-z0-9-]+\.)*polinela\.ac\.id)$/i.test(email))) {
    throw new ValidationError('Gunakan email @gmail.com atau email institusi Polinela yang terdaftar.');
  }
  let validated;
  try { validated = validatePaymentProofFile(file); }
  catch { throw new ValidationError('Unggah satu berkas identitas PDF, JPG, atau PNG yang valid, maksimal 5 MB.'); }
  const label = category === 'MAHASISWA' ? 'ktm' : category === 'DOSEN_PEGAWAI' ? 'kartu-pegawai' : 'identitas-umum';
  return { ...validated, fileName: validated.fileName.replace('bukti-pembayaran', label) };
}

export function validateIdentityContent(content, mimeType) {
  try { validatePaymentProofContent(content, mimeType); }
  catch { throw new ValidationError('Isi berkas identitas harus sesuai format PDF, JPG, atau PNG, maksimal 5 MB.'); }
}

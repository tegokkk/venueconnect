export const IDENTITY_CATEGORIES = {
  MAHASISWA: { label: 'Mahasiswa Polinela', document: 'KTM Polinela aktif' },
  DOSEN_PEGAWAI: { label: 'Dosen / Pegawai Polinela', document: 'Kartu pegawai / identitas institusi Polinela' },
  UMUM: { label: 'Masyarakat Umum', document: 'Identitas diri (KTP, SIM, atau paspor)' }
};

export function identityFileError(file) {
  const extensions = { 'application/pdf': /\.pdf$/i, 'image/jpeg': /\.jpe?g$/i, 'image/png': /\.png$/i };
  if (!file || file.size < 8 || file.size > 5 * 1024 * 1024 || !extensions[file.type]?.test(file.name)) {
    return 'Pilih satu berkas PDF, JPG, atau PNG yang valid, maksimal 5 MB.';
  }
  return '';
}

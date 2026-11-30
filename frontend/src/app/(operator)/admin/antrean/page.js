import AdminAntreanContent from './antrean-content';

// This page is intentionally withheld by OperatorShell until access is verified.
// Keep route configuration here: `instant` is not supported in Client Components.
export const instant = false;

export const metadata = {
  title: 'Antrean Pemeriksaan | Dasbor Pengelola',
  description: 'Daftar pengajuan peminjaman dan penyewaan gedung yang menunggu pemeriksaan pengelola.'
};

export default function AdminAntreanPage() {
  return <AdminAntreanContent />;
}

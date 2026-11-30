import AdminRekapContent from './rekap-content';

// This page is intentionally withheld by OperatorShell until access is verified.
// Keep route configuration here: `instant` is not supported in Client Components.
export const instant = false;

export const metadata = {
  title: 'Rekap Laporan PDF & Excel | Dasbor Pengelola',
  description: 'Unduh rekapitulasi peminjaman dan penyewaan gedung dalam format PDF dan Excel perminggu, perbulan, atau pertahun.'
};

export default function AdminRekapPage() {
  return <AdminRekapContent />;
}

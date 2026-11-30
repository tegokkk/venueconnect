import AdminTrafikContent from './trafik-content';

// This page is intentionally withheld by OperatorShell until access is verified.
// Keep route configuration here: `instant` is not supported in Client Components.
export const instant = false;

export const metadata = {
  title: 'Trafik Website | Dasbor Pengelola',
  description: 'Statistik kunjungan halaman publik VenueConnect Politeknik Negeri Lampung.'
};

export default function AdminTrafikPage() {
  return <AdminTrafikContent />;
}

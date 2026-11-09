import MemberBookingsDashboard from './member-bookings';

export const metadata = {
  title: 'Dashboard Pemohon',
  description: 'Daftar dan status peminjaman gedung civitas Polinela.',
};

export default function MemberDashboard() {
  return <MemberBookingsDashboard />;
}

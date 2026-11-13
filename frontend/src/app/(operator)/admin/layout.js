// OperatorShell intentionally waits for client-side session and role checks
// before rendering this segment, so it cannot guarantee instant navigation.
export const instant = false;

export const metadata = {
  title: 'Dasbor Administrasi Pengelola',
  description: 'Pengelolaan operasional gedung, verifikasi peminjaman, pembayaran sewa, dan jadwal fasilitas Polinela.',
};

export default function AdminLayout({ children }) {
  return <div className="w-full">{children}</div>;
}

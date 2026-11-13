import MemberShell from '@/components/member/member-shell';

export const metadata = {
  title: 'Notifikasi Pengajuan',
  description: 'Pemberitahuan terkini status pengajuan, pembayaran, dan jadwal fasilitas.',
};

export default function NotifikasiLayout({ children }) {
  return <MemberShell>{children}</MemberShell>;
}

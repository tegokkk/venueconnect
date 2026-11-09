import UsagePanel from '../gedung/usage-panel';
import UsageHistoryPanel from '../gedung/usage-history-panel';

export const metadata = {
  title: 'Pengembalian & Penyelesaian Ruang | Panel Administrasi Polinela',
};

export default function PengembalianPage() {
  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#245C4D]">
          Operasional Lapangan · Pengembalian &amp; Penutupan
        </p>
        <h1 className="mt-1 text-lg font-bold text-[#17191B] sm:text-xl">
          Pengembalian Kunci &amp; Penyelesaian Penggunaan
        </h1>
        <p className="mt-0.5 text-xs text-[#626A6C]">
          Pantau transaksi yang sedang digunakan atau melewati jadwal selesai, catat pengembalian kunci, serta selesaikan siklus peminjaman/penyewaan.
        </p>
      </header>
      <UsagePanel mode="handover" defaultFilter="IN_USE" />
      <UsageHistoryPanel />
    </div>
  );
}


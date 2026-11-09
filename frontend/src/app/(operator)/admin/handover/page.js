import UsagePanel from '../gedung/usage-panel';
import UsageHistoryPanel from '../gedung/usage-history-panel';

export const metadata = {
  title: 'Penyerahan & Pengembalian Ruang | Panel Administrasi Polinela',
};

export default function HandoverPage() {
  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#245C4D]">
          Operasional Lapangan · Petugas Gedung &amp; Admin Rumah Tangga
        </p>
        <h1 className="mt-1 text-lg font-bold text-[#17191B] sm:text-xl">
          Penyerahan Kunci (Check-in), Pengembalian (Check-out), &amp; Penyelesaian
        </h1>
        <p className="mt-0.5 text-xs text-[#626A6C]">
          Catat kondisi ruang saat penyerahan kunci sebelum acara dimulai, periksa kondisi ruang saat pengembalian kunci setelah acara selesai, dan tandai penggunaan selesai.
        </p>
      </header>
      <UsagePanel mode="handover" defaultFilter="ALL" />
      <UsageHistoryPanel />
    </div>
  );
}

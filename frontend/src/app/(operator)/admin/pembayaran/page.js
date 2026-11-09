import PaymentPanel from './payment-panel';

export const metadata = {
  title: 'Verifikasi Pembayaran Sewa | Ruang Kerja Operator',
};

export default function PaymentQueuePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
        <p className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">
          Ruang Kerja VERIFIER &amp; ADMIN
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#17191B] sm:text-3xl">
          Verifikasi Pembayaran Sewa Gedung
        </h1>
        <p className="mt-1 text-sm text-[#626A6C]">
          Periksa kesesuaian referensi transfer dan unduh bukti pembayaran sewa luar kampus sebelum mengunci jadwal gedung.
        </p>
      </header>
      <PaymentPanel />
    </div>
  );
}

import PaymentPanel from './payment-panel';

export const instant = false;

export const metadata = {
  title: 'Verifikasi Pembayaran Sewa | Ruang Kerja Operator',
};

export default function PaymentQueuePage() {
  return (
    <div className="space-y-4">
      <PaymentPanel />
    </div>
  );
}

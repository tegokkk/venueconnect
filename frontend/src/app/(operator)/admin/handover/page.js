import UsagePanel from '../gedung/usage-panel';
import UsageHistoryPanel from '../gedung/usage-history-panel';

export const instant = false;

export const metadata = {
  title: 'Penyerahan & Pengembalian Ruang | Panel Administrasi Polinela',
};

export default function HandoverPage() {
  return (
    <div className="space-y-4">
      <UsagePanel mode="handover" defaultFilter="ALL" />
      <UsageHistoryPanel />
    </div>
  );
}

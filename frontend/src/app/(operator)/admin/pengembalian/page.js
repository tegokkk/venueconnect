import UsagePanel from '../gedung/usage-panel';
import UsageHistoryPanel from '../gedung/usage-history-panel';

export const instant = false;

export const metadata = {
  title: 'Pengembalian & Penyelesaian Ruang | Panel Administrasi Polinela',
};

export default function PengembalianPage() {
  return (
    <div className="space-y-4">
      <UsagePanel mode="handover" defaultFilter="IN_USE" />
      <UsageHistoryPanel />
    </div>
  );
}


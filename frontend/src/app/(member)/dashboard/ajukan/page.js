import { Suspense } from 'react';
import DashboardAjukanView from './ajukan-view';

export const metadata = {
  title: 'Ajukan Penggunaan Gedung | Dashboard Pemohon',
  description: 'Formulir pengajuan peminjaman dan penyewaan fasilitas Politeknik Negeri Lampung.',
};

export default function DashboardAjukanPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 animate-pulse rounded-2xl border border-[#D9DFD9] bg-white" />
          <div className="h-96 animate-pulse rounded-2xl border border-[#D9DFD9] bg-white" />
        </div>
      }
    >
      <DashboardAjukanView />
    </Suspense>
  );
}

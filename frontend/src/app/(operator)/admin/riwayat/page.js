'use client';

import useSWR from 'swr';
import {
  CheckCircle2,
  XCircle,
  Ban,
  Clock
} from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';
import UsageHistoryPanel from '@/app/(operator)/admin/gedung/usage-history-panel';
import { getAdminBookingSummary } from '@/lib/api-client';

const HISTORY_QUICK_TABS = [
  {
    id: 'ALL_HISTORY',
    label: 'Semua Riwayat',
    status: '',
    statusGroup: 'HISTORY'
  },
  {
    id: 'COMPLETED_ONLY',
    label: 'Selesai',
    status: 'COMPLETED',
    statusGroup: 'HISTORY'
  },
  {
    id: 'REJECTED_ONLY',
    label: 'Ditolak',
    status: 'REJECTED',
    statusGroup: 'HISTORY'
  },
  {
    id: 'CANCELLED_ONLY',
    label: 'Dibatalkan',
    status: 'CANCELLED',
    statusGroup: 'HISTORY'
  },
  {
    id: 'EXPIRED_ONLY',
    label: 'Kedaluwarsa',
    status: 'EXPIRED',
    statusGroup: 'HISTORY'
  }
];

export default function AdminRiwayatPage() {
  const { data: summaryPayload } = useSWR('admin-history-summary', getAdminBookingSummary);
  const byStatus = summaryPayload?.data?.byStatus || {};

  return (
    <div className="space-y-4">
      {/* Compact 4-Metric Summary Strip */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-3.5 shadow-xs sm:px-5 sm:py-3.5">
        <div className="flex items-center gap-2 border-b border-[#E8ECE8] pb-2.5">
          <h1 className="text-base font-bold text-[#17191B]">Ringkasan Arsip</h1>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#B9DEC9] bg-[#E8F6EE]/65 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#166534]">
              <span>Selesai</span>
              <CheckCircle2 size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {byStatus.COMPLETED ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#F2C9C4] bg-[#FDECEB]/70 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#B42318]">
              <span>Ditolak</span>
              <XCircle size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {byStatus.REJECTED ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#505759]">
              <span>Dibatalkan</span>
              <Ban size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {byStatus.CANCELLED ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#E9D7A7] bg-[#FBF4E2]/70 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#854D0E]">
              <span>Kedaluwarsa</span>
              <Clock size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {byStatus.EXPIRED ?? 0}
            </p>
          </div>
        </div>
      </section>

      <AdminBookingsManager
        title="Daftar Riwayat Pengajuan"
        defaultStatusGroup="HISTORY"
        statusOptions={['COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED']}
        showPaymentColumn={true}
        showHandoverColumn={true}
        quickFilterTabs={HISTORY_QUICK_TABS}
      />

      <UsageHistoryPanel />
    </div>
  );
}

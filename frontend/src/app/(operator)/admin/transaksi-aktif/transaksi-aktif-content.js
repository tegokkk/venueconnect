'use client';

import Link from 'next/link';
import useSWR from 'swr';
import {
  KeyRound,
  AlertTriangle,
  Clock,
  CheckCircle2,
  CalendarDays
} from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';
import { getAdminBookingSummary } from '@/lib/api-client';

const ACTIVE_QUICK_TABS = [
  {
    id: 'ALL_ACTIVE',
    label: 'Semua Aktif',
    status: '',
    statusGroup: 'ACTIVE',
    handoverFilter: '',
    sort: 'startsAt_asc'
  },
  {
    id: 'CONFIRMED_ONLY',
    label: 'Terkonfirmasi',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: '',
    sort: 'startsAt_asc'
  },
  {
    id: 'IN_USE',
    label: 'Sedang Digunakan',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: 'IN_USE',
    sort: 'startsAt_asc'
  },
  {
    id: 'OVERDUE',
    label: 'Terlambat',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: 'OVERDUE',
    sort: 'startsAt_asc'
  },
  {
    id: 'RETURNED_READY',
    label: 'Kunci Kembali',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: 'RETURNED',
    sort: 'startsAt_asc'
  },
  {
    id: 'AWAITING_PAYMENT',
    label: 'Tunggu Bayar',
    status: 'AWAITING_PAYMENT',
    statusGroup: 'ACTIVE',
    handoverFilter: '',
    sort: 'startsAt_asc'
  }
];

export default function AdminTransaksiAktifPage() {
  const { data: summaryPayload, mutate: mutateSummary } = useSWR(
    'admin-active-summary',
    getAdminBookingSummary
  );
  const summary = summaryPayload?.data || {};

  return (
    <div className="space-y-4">
      {/* Compact 4-Metric Summary Strip */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-3.5 shadow-xs sm:px-5 sm:py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8ECE8] pb-2.5">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-[#17191B]">Transaksi Aktif</h1>
            <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
              {summary.activeTransactionsCount ?? 0} aktif
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/handover"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#17191B] px-3 text-xs font-semibold text-white hover:bg-[#245C4D]"
            >
              <KeyRound size={12} />
              <span>Serah Kunci</span>
            </Link>
            <Link
              href="/admin/jadwal"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <CalendarDays size={12} className="text-[#245C4D]" />
              <span>Kalender</span>
            </Link>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#B9DEC9] bg-[#E8F6EE]/65 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#166534]">
              <span>Terkonfirmasi</span>
              <CheckCircle2 size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {summary.activeTransactionsCount ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#17191B]">
              <span>Serah Kunci Hari Ini</span>
              <KeyRound size={12} className="text-[#245C4D]" />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {summary.handoverTodayCount ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#E9D7A7] bg-[#FBF4E2]/70 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#854D0E]">
              <span>Sedang Digunakan</span>
              <Clock size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {summary.inUseCount ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#F2C9C4] bg-[#FDECEB]/75 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#B42318]">
              <span>Melewati Jadwal</span>
              <AlertTriangle size={12} />
            </div>
            <p className="mt-1 text-xl font-extrabold text-[#17191B] tabular-nums">
              {summary.overdueReturnCount ?? 0}
            </p>
          </div>
        </div>
      </section>

      <AdminBookingsManager
        title="Daftar Transaksi Aktif"
        defaultStatusGroup="ACTIVE"
        statusOptions={['CONFIRMED', 'AWAITING_PAYMENT']}
        showPaymentColumn={true}
        showHandoverColumn={true}
        quickFilterTabs={ACTIVE_QUICK_TABS}
        onMutateSuccess={() => mutateSummary()}
      />
    </div>
  );
}

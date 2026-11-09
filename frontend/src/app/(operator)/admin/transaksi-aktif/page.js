'use client';

import Link from 'next/link';
import useSWR from 'swr';
import {
  Activity,
  KeyRound,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  CalendarDays
} from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';
import { getAdminBookingSummary } from '@/lib/api-client';

const ACTIVE_QUICK_TABS = [
  {
    id: 'ALL_ACTIVE',
    label: 'Semua Transaksi Aktif',
    status: '',
    statusGroup: 'ACTIVE',
    handoverFilter: '',
    sort: 'startsAt_asc'
  },
  {
    id: 'CONFIRMED_ONLY',
    label: 'Terkonfirmasi (Siap Pakai)',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: '',
    sort: 'startsAt_asc'
  },
  {
    id: 'IN_USE',
    label: 'Sedang Digunakan (Kunci Dibawa)',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: 'IN_USE',
    sort: 'startsAt_asc'
  },
  {
    id: 'OVERDUE',
    label: 'Melewati Jadwal / Terlambat',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: 'OVERDUE',
    sort: 'startsAt_asc'
  },
  {
    id: 'RETURNED_READY',
    label: 'Kunci Kembali (Siap Ditutup)',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    handoverFilter: 'RETURNED',
    sort: 'startsAt_asc'
  },
  {
    id: 'AWAITING_PAYMENT',
    label: 'Menunggu Pembayaran Sewa',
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
    <div className="space-y-5">
      {/* Header & Live Metrics */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#173B32]">
                <Activity size={12} />
                <span>Pemantauan Pelaksanaan</span>
              </span>
            </div>
            <h1 className="mt-1.5 text-lg font-bold text-[#17191B] sm:text-xl">
              Transaksi Peminjaman &amp; Penyewaan Aktif
            </h1>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Pantau jadwal yang sedang berjalan, status penyerahan kunci, keterlambatan pengembalian, serta penyelesaian penggunaan gedung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/handover"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#17191B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#245C4D]"
            >
              <KeyRound size={14} />
              <span>Catat Serah-Terima / Pengembalian</span>
              <ArrowUpRight size={13} />
            </Link>
            <Link
              href="/admin/jadwal"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-white px-3.5 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <CalendarDays size={14} className="text-[#245C4D]" />
              <span>Buka Kalender Jadwal</span>
            </Link>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#B9DEC9] bg-[#E8F6EE]/65 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#166534]">
              <span>Total Transaksi Aktif</span>
              <CheckCircle2 size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {summary.activeTransactionsCount ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Terkonfirmasi &amp; menunggu bayar</p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#17191B]">
              <span>Penyerahan Hari Ini</span>
              <KeyRound size={14} className="text-[#245C4D]" />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {summary.handoverTodayCount ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Jadwal hari ini belum serah kunci</p>
          </div>

          <div className="rounded-xl border border-[#E9D7A7] bg-[#FBF4E2]/70 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#854D0E]">
              <span>Sedang Digunakan</span>
              <Clock size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {summary.inUseCount ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Kunci sedang dibawa pemohon</p>
          </div>

          <div className="rounded-xl border border-[#F2C9C4] bg-[#FDECEB]/75 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#B42318]">
              <span>Melewati Jadwal Selesai</span>
              <AlertTriangle size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {summary.overdueReturnCount ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Perlu segera dikembalikan / ditutup</p>
          </div>
        </div>
      </section>

      <AdminBookingsManager
        title="Daftar Peminjaman & Penyewaan Aktif"
        subtitle="Diurutkan dari jadwal terdekat agar petugas mudah memantau kegiatan hari ini dan mendeteksi keterlambatan."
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


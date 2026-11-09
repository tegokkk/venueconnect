'use client';

import useSWR from 'swr';
import {
  History,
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
    label: 'Selesai (COMPLETED)',
    status: 'COMPLETED',
    statusGroup: 'HISTORY'
  },
  {
    id: 'REJECTED_ONLY',
    label: 'Ditolak (REJECTED)',
    status: 'REJECTED',
    statusGroup: 'HISTORY'
  },
  {
    id: 'CANCELLED_ONLY',
    label: 'Dibatalkan (CANCELLED)',
    status: 'CANCELLED',
    statusGroup: 'HISTORY'
  },
  {
    id: 'EXPIRED_ONLY',
    label: 'Kedaluwarsa (EXPIRED)',
    status: 'EXPIRED',
    statusGroup: 'HISTORY'
  }
];

export default function AdminRiwayatPage() {
  const { data: summaryPayload } = useSWR('admin-history-summary', getAdminBookingSummary);
  const byStatus = summaryPayload?.data?.byStatus || {};

  return (
    <div className="space-y-6">
      {/* Header & Summary Cards */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F5F2] px-2 py-0.5 text-[11px] font-bold text-[#17191B]">
              <History size={12} />
              <span>Arsip &amp; Laporan Operasional</span>
            </span>
          </div>
          <h1 className="mt-1.5 text-lg font-bold text-[#17191B] sm:text-xl">
            Riwayat Peminjaman, Penyewaan, &amp; Log Audit Petugas
          </h1>
          <p className="mt-0.5 text-xs text-[#626A6C]">
            Tinjau kembali seluruh pengajuan yang telah selesai, ditolak, dibatalkan oleh pemohon, atau kedaluwarsa karena melewati batas waktu pembayaran.
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#B9DEC9] bg-[#E8F6EE]/65 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#166534]">
              <span>Selesai Digunakan</span>
              <CheckCircle2 size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {byStatus.COMPLETED ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Siklus peminjaman/sewa tuntas</p>
          </div>

          <div className="rounded-xl border border-[#F2C9C4] bg-[#FDECEB]/70 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#B42318]">
              <span>Ditolak</span>
              <XCircle size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {byStatus.REJECTED ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Tidak memenuhi syarat / bentrok</p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#505759]">
              <span>Dibatalkan Pemohon</span>
              <Ban size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {byStatus.CANCELLED ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Dibatalkan sebelum persetujuan</p>
          </div>

          <div className="rounded-xl border border-[#E9D7A7] bg-[#FBF4E2]/70 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-[#854D0E]">
              <span>Kedaluwarsa</span>
              <Clock size={14} />
            </div>
            <p className="mt-1.5 text-xl font-extrabold text-[#17191B]">
              {byStatus.EXPIRED ?? 0}
            </p>
            <p className="text-[11px] text-[#505759]">Melewati batas waktu bayar</p>
          </div>
        </div>
      </section>

      <AdminBookingsManager
        title="Tabel Arsip Pengajuan (Selesai, Ditolak, Dibatalkan, Kedaluwarsa)"
        subtitle="Gunakan filter rentang tanggal, gedung, atau jenis pengajuan untuk menyusun rekapitulasi penggunaan fasilitas."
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


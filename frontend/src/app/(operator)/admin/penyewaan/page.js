'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ReceiptText,
  CreditCard,
  Clock,
  CheckCircle2,
  ArrowUpRight
} from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';
import PaymentPanel from '@/app/(operator)/admin/pembayaran/payment-panel';

const RENTAL_QUICK_TABS = [
  {
    id: 'ALL_RENTAL',
    label: 'Semua Penyewaan',
    status: '',
    statusGroup: 'ALL'
  },
  {
    id: 'QUEUE_RENTAL',
    label: 'Baru / Ditinjau',
    status: '',
    statusGroup: 'QUEUE'
  },
  {
    id: 'AWAITING_PAYMENT',
    label: 'Menunggu Pembayaran',
    status: 'AWAITING_PAYMENT',
    statusGroup: 'ALL'
  },
  {
    id: 'CONFIRMED_RENTAL',
    label: 'Lunas & Terkonfirmasi',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE'
  },
  {
    id: 'HISTORY_RENTAL',
    label: 'Selesai / Kedaluwarsa',
    status: '',
    statusGroup: 'HISTORY'
  }
];

export default function AdminPenyewaanPage() {
  const [activeView, setActiveView] = useState('BOOKINGS');

  return (
    <div className="space-y-5">
      {/* Header & Rental Workflow Banner */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FBF4E2] px-2 py-0.5 text-[11px] font-bold text-[#854D0E]">
                <ReceiptText size={12} />
                <span>Penyewaan Umum / Komersial</span>
              </span>
            </div>
            <h1 className="mt-1.5 text-lg font-bold text-[#17191B] sm:text-xl">
              Pengelolaan Pengajuan Penyewaan &amp; Pembayaran
            </h1>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Pantau pengajuan sewa ruang oleh pemohon umum, periksa kesesuaian jadwal dan tarif sewa, serta kelola status verifikasi pembayaran.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('BOOKINGS')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeView === 'BOOKINGS'
                  ? 'bg-[#17191B] text-white'
                  : 'border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]'
              }`}
            >
              <ReceiptText size={14} />
              <span>Daftar Pengajuan Sewa</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('PAYMENTS')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeView === 'PAYMENTS'
                  ? 'bg-[#245C4D] text-white'
                  : 'border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]'
              }`}
            >
              <CreditCard size={14} />
              <span>Antrean Verifikasi Bukti Bayar</span>
            </button>

            <Link
              href="/admin/gedung"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-[#F4F5F2] px-3.5 py-2 text-xs font-semibold text-[#17191B] hover:bg-white"
            >
              <span>Atur Tarif Gedung</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>

        {/* Rental Business Rules Info */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17191B]">
              <ReceiptText size={15} className="text-[#854D0E]" />
              <span>1. Tinjauan &amp; Persetujuan Sewa</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#505759]">
              Saat pengajuan sewa disetujui di menu Persetujuan, sistem menerbitkan tagihan sesuai snapshot tarif gedung dan menetapkan status <strong>Menunggu Pembayaran</strong>.
            </p>
          </div>

          <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17191B]">
              <Clock size={15} className="text-[#1D4ED8]" />
              <span>2. Unggah Bukti &amp; Tenggat Waktu</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#505759]">
              Pemohon wajib mengunggah bukti bayar sebelum tenggat waktu berakhir. Pembayaran tidak ditandai lunas otomatis sebelum diverifikasi petugas.
            </p>
          </div>

          <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17191B]">
              <CheckCircle2 size={15} className="text-[#166534]" />
              <span>3. Konfirmasi &amp; Serah-Terima</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#505759]">
              Setelah Verifikator menyetujui bukti bayar, status berubah menjadi <strong>Terkonfirmasi</strong> dan gedung siap diserahkan pada hari pelaksanaan.
            </p>
          </div>
        </div>
      </section>

      {activeView === 'BOOKINGS' ? (
        <AdminBookingsManager
          title="Daftar Pengajuan Penyewaan Umum"
          subtitle="Menampilkan seluruh pengajuan penyewaan beserta rincian tarif, tenggat bayar, dan status verifikasi pembayaran."
          defaultBookingType="RENTAL"
          lockedBookingType={true}
          defaultStatusGroup="ALL"
          showPaymentColumn={true}
          showHandoverColumn={true}
          quickFilterTabs={RENTAL_QUICK_TABS}
        />
      ) : (
        <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-6">
          <div className="mb-4 border-b border-[#E1E5E1] pb-3">
            <h2 className="text-base font-bold text-[#17191B]">
              Antrean Verifikasi Bukti Pembayaran Penyewaan
            </h2>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Khusus petugas dengan wewenang Verifikator Pembayaran (Payment Verifier) untuk memeriksa bukti transfer dan mengonfirmasi pelunasan sewa.
            </p>
          </div>
          <PaymentPanel />
        </section>
      )}
    </div>
  );
}


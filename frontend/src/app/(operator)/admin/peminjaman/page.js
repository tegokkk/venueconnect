'use client';

import Link from 'next/link';
import { FileSpreadsheet, GraduationCap, Briefcase, CheckCircle2, ArrowUpRight } from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';

const LOAN_QUICK_TABS = [
  {
    id: 'ALL_INTERNAL',
    label: 'Semua Peminjaman',
    status: '',
    statusGroup: 'ALL',
    category: ''
  },
  {
    id: 'QUEUE_INTERNAL',
    label: 'Menunggu Pemeriksaan',
    status: '',
    statusGroup: 'QUEUE',
    category: ''
  },
  {
    id: 'MAHASISWA_ONLY',
    label: 'Mahasiswa (Wajib PDF)',
    status: '',
    statusGroup: 'ALL',
    category: 'MAHASISWA'
  },
  {
    id: 'PEGAWAI_ONLY',
    label: 'Dosen / Pegawai',
    status: '',
    statusGroup: 'ALL',
    category: 'DOSEN_PEGAWAI'
  },
  {
    id: 'REVISION',
    label: 'Menunggu Revisi Berkas',
    status: 'REVISION_REQUESTED',
    statusGroup: 'ALL',
    category: ''
  },
  {
    id: 'ACTIVE_INTERNAL',
    label: 'Terkonfirmasi / Aktif',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    category: ''
  }
];

export default function AdminPeminjamanPage() {
  return (
    <div className="space-y-5">
      {/* Page Header & Rules Banner */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#173B32]">
                <FileSpreadsheet size={12} />
                <span>Peminjaman Internal (Non-Komersial)</span>
              </span>
            </div>
            <h1 className="mt-1.5 text-lg font-bold text-[#17191B] sm:text-xl">
              Pengelolaan Pengajuan Peminjaman Sivitas Akademika
            </h1>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Periksa kelengkapan surat permohonan kegiatan Mahasiswa serta pengajuan unit kerja Dosen/Pegawai sebelum diteruskan ke tahap persetujuan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/persetujuan"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#17191B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#245C4D]"
            >
              <CheckCircle2 size={14} />
              <span>Antrean Persetujuan Akhir</span>
              <ArrowUpRight size={13} />
            </Link>
            <Link
              href="/admin/handover"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-white px-3.5 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <span>Penyerahan Kunci</span>
            </Link>
          </div>
        </div>

        {/* Rule Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17191B]">
              <GraduationCap size={15} className="text-[#245C4D]" />
              <span>Peminjaman Mahasiswa</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#505759]">
              Wajib melampirkan 1 berkas surat pengantar/proposal PDF. Jika berkas belum lengkap, gunakan tindakan <strong>Minta Revisi</strong> pada halaman detail.
            </p>
          </div>

          <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17191B]">
              <Briefcase size={15} className="text-[#245C4D]" />
              <span>Peminjaman Dosen &amp; Pegawai</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#505759]">
              Diperuntukkan bagi kegiatan akademik, rapat jurusan, atau agenda institusi dengan akun terotorisasi sivitas Polinela.
            </p>
          </div>

          <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17191B]">
              <CheckCircle2 size={15} className="text-[#245C4D]" />
              <span>Alur Status Peminjaman</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#505759]">
              Diajukan → Ditinjau Admin → Menunggu Persetujuan → <strong>Terkonfirmasi</strong> (tanpa tagihan sewa) → Serah-Terima Kunci → Selesai.
            </p>
          </div>
        </div>
      </section>

      {/* Internal Bookings Manager */}
      <AdminBookingsManager
        title="Daftar Pengajuan Peminjaman Internal"
        subtitle="Menampilkan seluruh pengajuan peminjaman oleh Mahasiswa dan Dosen/Pegawai."
        defaultBookingType="INTERNAL"
        lockedBookingType={true}
        defaultStatusGroup="ALL"
        showPaymentColumn={false}
        showHandoverColumn={true}
        quickFilterTabs={LOAN_QUICK_TABS}
      />
    </div>
  );
}


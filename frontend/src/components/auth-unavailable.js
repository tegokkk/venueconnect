import Link from 'next/link';
import Image from 'next/image';
import {
  CircleUserRound,
  UserRoundPlus,
  Mail,
  Lock,
  User,
  ShieldAlert,
  ArrowRight,
  Building2,
  CalendarDays
} from 'lucide-react';

export default function AuthUnavailable({ mode }) {
  const isRegister = mode === 'register';

  return (
    <div className="relative flex min-h-[75vh] items-center justify-center px-4 py-12 sm:px-6">
      <section
        aria-labelledby="auth-heading"
        className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-[#E1E5E1] bg-white p-7 shadow-2xs sm:p-10"
      >
        {/* Brand & Institution Badge */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#E1E5E1] bg-[#F4F5F2] p-2">
            <Image
              src="/images/polinela-logo.png"
              width={40}
              height={38}
              alt="Logo Politeknik Negeri Lampung"
              className="object-contain"
            />
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#245C4D]">
            VenueConnect Polinela
          </span>
          <h1 id="auth-heading" className="mt-1 text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">
            {isRegister ? 'Pendaftaran Akun Pemohon' : 'Masuk ke Portal Layanan'}
          </h1>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#626A6C] sm:text-sm">
            {isRegister
              ? 'Pendaftaran akun civitas akademika dan pemohon luar kampus.'
              : 'Akses akun untuk memantau status berkas, jadwal, dan riwayat pengajuan.'}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] p-1 text-xs font-bold text-[#626A6C]">
          <Link
            href="/masuk"
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full py-2.5 transition-all ${
              !isRegister
                ? 'bg-[#17191B] text-white'
                : 'text-[#626A6C] hover:text-[#17191B]'
            }`}
          >
            <CircleUserRound size={15} />
            <span>Masuk</span>
          </Link>
          <Link
            href="/daftar"
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full py-2.5 transition-all ${
              isRegister
                ? 'bg-[#17191B] text-white'
                : 'text-[#626A6C] hover:text-[#17191B]'
            }`}
          >
            <UserRoundPlus size={15} />
            <span>Daftar Akun</span>
          </Link>
        </div>

        {/* Status Notice Banner */}
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-[16px] border border-[#854D0E]/25 bg-[#FEF3C7] p-4 text-xs leading-relaxed text-[#854D0E]"
        >
          <ShieldAlert size={18} className="mt-0.5 shrink-0 text-[#854D0E]" />
          <div>
            <p className="font-bold">Konfigurasi Autentikasi Kampus</p>
            <p className="mt-0.5">
              Integrasi Single Sign-On (SSO) institusional sedang dipersiapkan oleh unit pengelola teknologi informasi.
              Anda tetap dapat menjelajahi katalog dan jadwal secara publik.
            </p>
          </div>
        </div>

        {/* Disabled Form Preview */}
        <form className="space-y-4" aria-label={isRegister ? 'Form pendaftaran' : 'Form masuk'}>
          <fieldset disabled className="space-y-3.5 opacity-60">
            {isRegister && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#17191B]">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" />
                  <input
                    placeholder="Nama lengkap Anda..."
                    className="w-full rounded-[12px] border border-[#E1E5E1] bg-[#F4F5F2] py-2.5 pl-10 pr-3 text-sm text-[#17191B]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#17191B]">
                Email Institusi / Pribadi
              </label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" />
                <input
                  type="email"
                  placeholder="nama@polinela.ac.id"
                  className="w-full rounded-[12px] border border-[#E1E5E1] bg-[#F4F5F2] py-2.5 pl-10 pr-3 text-sm text-[#17191B]"
                />
              </div>
            </div>

            {isRegister && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#17191B]">
                  Kategori Pemohon
                </label>
                <select
                  defaultValue=""
                  className="w-full rounded-[12px] border border-[#E1E5E1] bg-[#F4F5F2] px-3 py-2.5 text-sm text-[#17191B]"
                >
                  <option value="" disabled>Pilih kategori pemohon</option>
                  <option>Mahasiswa Polinela (Peminjaman Internal)</option>
                  <option>Dosen / Tenaga Kependidikan Polinela</option>
                  <option>Penyewa Luar Kampus / Instansi Umum</option>
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#17191B]">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" />
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full rounded-[12px] border border-[#E1E5E1] bg-[#F4F5F2] py-2.5 pl-10 pr-3 text-sm text-[#17191B]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#E1E5E1] px-5 text-sm font-semibold text-[#626A6C]"
            >
              <span>{isRegister ? 'Pendaftaran Segera Tersedia' : 'Masuk Segera Tersedia'}</span>
            </button>
          </fieldset>
        </form>

        {/* Public Alternatives Action */}
        <div className="mt-8 border-t border-[#E1E5E1] pt-6">
          <p className="mb-3 text-center text-xs font-medium text-[#626A6C]">
            Jelajahi fasilitas yang tersedia saat ini:
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/gedung"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <Building2 size={14} className="text-[#245C4D]" />
              <span>Lihat Katalog Gedung</span>
            </Link>
            <Link
              href="/jadwal"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <CalendarDays size={14} className="text-[#245C4D]" />
              <span>Kalender Jadwal</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

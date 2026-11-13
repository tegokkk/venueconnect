'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  User,
  ShieldCheck,
  Mail,
  LogIn,
  CheckCircle2,
  Building2,
  LayoutDashboard
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import IdentityVerificationForm from '@/components/identity-verification-form';
import ProfileContactForm from '@/components/profile-contact-form';

const CATEGORY_LABELS = {
  MAHASISWA: 'Sivitas Akademika (Mahasiswa)',
  DOSEN_PEGAWAI: 'Sivitas Akademika (Dosen & Teknisi)',
  UMUM: 'Masyarakat Umum (Eksternal)'
};

const CATEGORY_DESCRIPTIONS = {
  MAHASISWA:
    'Akses peminjaman gedung internal kegiatan kemahasiswaan (bebas biaya sewa, wajib mengunggah Surat Permohonan / Proposal PDF).',
  DOSEN_PEGAWAI:
    'Akses peminjaman gedung internal kegiatan akademik, jurusan, laboratorium, dan unit kerja Politeknik Negeri Lampung.',
  UMUM:
    'Akses penyewaan gedung dan fasilitas kampus untuk kegiatan eksternal sesuai tarif resmi Badan Layanan Umum (BLU).'
};

export default function MemberProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get('/me', { cache: 'no-store' })
      .then((res) => {
        if (cancelled) return;
        if (res?.success && res.data) {
          setProfile(res.data);
          setUnauthenticated(false);
        } else {
          setUnauthenticated(true);
        }
      })
      .catch(() => {
        if (!cancelled) setUnauthenticated(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const categoryKey = profile?.applicantCategory || profile?.accountCategory || 'UMUM';

  useEffect(() => {
    if (!profile?.email) return;
    try { window.localStorage.removeItem(`vc_identity_${profile.email.toLowerCase()}`); }
    catch { /* Remove obsolete identity metadata when browser storage is available. */ }
  }, [profile?.email]);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div>
          <h1 className="text-base font-bold text-[#17191B] sm:text-lg">
            Profil &amp; Identitas Akun
          </h1>
          <p className="mt-0.5 text-xs text-[#626A6C]">
            Informasi identitas akun terdaftar dan hak akses layanan peminjaman atau penyewaan gedung.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <LayoutDashboard size={13} className="text-[#245C4D]" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>
          <Link
            href="/gedung"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-3.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
          >
            <Building2 size={13} aria-hidden="true" />
            <span>Katalog Gedung</span>
          </Link>
        </div>
      </header>

      {/* Main Profile Card */}
      <section
        aria-labelledby="profile-heading"
        className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-6"
      >
        {loading ? (
          <p role="status" className="py-8 text-center text-xs text-[#626A6C]">
            Memeriksa sesi dan memuat profil akun…
          </p>
        ) : unauthenticated || !profile ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3.5 border-b border-[#E1E5E1] pb-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#D9DFD9] bg-[#F4F5F2] text-[#626A6C]">
                <User size={20} aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#854D0E]">
                  Belum Masuk Sesi
                </span>
                <h2 id="profile-heading" className="mt-1 text-base font-bold text-[#17191B]">
                  Sesi Akun Belum Aktif
                </h2>
                <p className="mt-0.5 text-xs text-[#626A6C]">
                  Masuk ke akun terdaftar Anda untuk melihat rincian profil, kategori pemohon, dan riwayat pengajuan fasilitas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/masuk"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
              >
                <LogIn size={14} aria-hidden="true" />
                <span>Masuk ke Akun</span>
              </Link>
              <Link
                href="/daftar"
                className="inline-flex h-9 items-center rounded-lg border border-[#D9DFD9] bg-white px-4 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
              >
                Daftar Akun Baru
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col gap-3.5 border-b border-[#E1E5E1] pb-4 sm:flex-row sm:items-center">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#17191B] text-white">
                <User size={22} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="profile-heading" className="text-base font-bold text-[#17191B] sm:text-lg">
                    {profile.name || 'Pengguna Terdaftar'}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#B9DEC9] bg-[#E8F6EE] px-2 py-0.5 text-[11px] font-bold text-[#166534]">
                    <CheckCircle2 size={11} aria-hidden="true" />
                    <span>Sesi Aktif</span>
                  </span>
                </div>
                {profile.email && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#626A6C]">
                    <Mail size={13} className="text-[#245C4D]" aria-hidden="true" />
                    <span>{profile.email}</span>
                  </p>
                )}
              </div>
            </div>

            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  Kategori Aktor
                </dt>
                <dd className="mt-1 text-xs font-bold text-[#17191B]">
                  {CATEGORY_LABELS[categoryKey] || categoryKey}
                </dd>
              </div>

              <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  Skema Layanan
                </dt>
                <dd className="mt-1 text-xs font-bold text-[#245C4D]">
                  {categoryKey === 'UMUM'
                    ? 'Penyewaan Umum (Tarif BLU)'
                    : 'Peminjaman Internal Polinela'}
                </dd>
              </div>

              <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3.5">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  Peran Sistem
                </dt>
                <dd className="mt-1 text-xs font-bold text-[#17191B]">
                  {Array.isArray(profile.roles) && profile.roles.length > 0
                    ? profile.roles.join(', ')
                    : 'MEMBER'}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3.5 text-xs text-[#17191B]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                <div>
                  <p className="font-bold">Cakupan Hak Akses Akun</p>
                  <p className="mt-0.5 leading-relaxed text-[#505759]">
                    {CATEGORY_DESCRIPTIONS[categoryKey] ||
                      'Perubahan kategori akun diverifikasi oleh Pengelola Subbagian Rumah Tangga.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
      {profile && !unauthenticated && <ProfileContactForm key={profile.id} profile={profile} onSaved={setProfile} />}
      {profile && !unauthenticated && <IdentityVerificationForm profile={profile} />}
    </div>
  );
}

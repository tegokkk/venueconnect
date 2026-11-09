'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { User, ShieldCheck, Mail, LogIn, CheckCircle2, Clock } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

const CATEGORY_LABELS = {
  MAHASISWA: 'Mahasiswa Polinela',
  DOSEN_PEGAWAI: 'Dosen / Pegawai Polinela',
  UMUM: 'Pemohon Umum / Eksternal'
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">Portal Pemohon</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">
          Profil &amp; Status Akun
        </h1>
        <p className="mt-1 text-sm text-[#626A6C]">
          Informasi identitas akun dan kategori layanan yang berlaku pada sesi Anda.
        </p>
      </div>

      <section aria-labelledby="profile-heading" className="overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs sm:p-8">
        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-[#626A6C]">
            Memeriksa sesi dan memuat profil akun…
          </p>
        ) : unauthenticated || !profile ? (
          <div className="space-y-5">
            <div className="flex items-start gap-4 border-b border-[#E1E5E1] pb-5">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-[#E1E5E1] bg-[#F4F5F2] text-[#626A6C]">
                <User size={26} aria-hidden="true" />
              </div>
              <div>
                <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#854D0E]">
                  Belum Masuk Sesi
                </span>
                <h2 id="profile-heading" className="mt-1.5 text-xl font-bold text-[#17191B]">
                  Sesi Akun Belum Aktif
                </h2>
                <p className="mt-1 text-sm text-[#626A6C]">
                  Masuk ke akun terdaftar Anda untuk melihat rincian profil, kategori pemohon, dan riwayat pengajuan fasilitas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/masuk"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
              >
                <LogIn size={16} aria-hidden="true" />
                <span>Masuk ke Akun</span>
              </Link>
              <Link
                href="/daftar"
                className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
              >
                Daftar Akun Baru
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 border-b border-[#E1E5E1] pb-6 sm:flex-row sm:items-center">
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#17191B] text-white">
                <User size={30} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="profile-heading" className="text-xl font-bold text-[#17191B]">
                    {profile.name || 'Pengguna Terdaftar'}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    <span>Sesi Aktif</span>
                  </span>
                </div>
                {profile.email && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#626A6C]">
                    <Mail size={14} className="text-[#245C4D]" aria-hidden="true" />
                    <span>{profile.email}</span>
                  </p>
                )}
              </div>
            </div>

            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Kategori Pemohon</dt>
                <dd className="mt-1 text-sm font-bold text-[#17191B]">
                  {CATEGORY_LABELS[profile.applicantCategory] || profile.applicantCategory || 'Pemohon Umum'}
                </dd>
              </div>

              <div className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Peran Sistem</dt>
                <dd className="mt-1 text-sm font-bold text-[#245C4D]">
                  {Array.isArray(profile.roles) && profile.roles.length > 0
                    ? profile.roles.join(', ')
                    : 'PEMOHON'}
                </dd>
              </div>
            </dl>

            <div className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4 text-sm text-[#17191B]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                <div>
                  <p className="font-bold">Penetapan Status Civitas Akademika</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#626A6C]">
                    Perubahan kategori akun dari Pemohon Umum menjadi Mahasiswa atau Dosen/Pegawai Polinela diverifikasi oleh ADMIN Subbagian Rumah Tangga.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#E1E5E1] pt-5">
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
              >
                Lihat Pengajuan Saya
              </Link>
              <Link
                href="/gedung"
                className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
              >
                Buka Katalog Gedung
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

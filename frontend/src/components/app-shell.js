'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MapPin, Clock, Info, ExternalLink } from 'lucide-react';

import SiteHeader from '@/components/site-header';
import AssistantWidget from '@/components/assistant-widget';

export default function AppShell({ children }) {
  const pathname = usePathname() || '';
  const isOperatorRoute =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/persetujuan' ||
    pathname.startsWith('/persetujuan/');

  if (isOperatorRoute) {
    return (
      <div id="main-content" tabIndex={-1} className="min-h-screen bg-[#F4F5F2] text-[#17191B]">
        {children}
      </div>
    );
  }

  return (
    <>
      {/* Desktop Architectural Backdrop behind the White Editorial Frame */}
      <div className="relative min-h-screen lg:px-5 lg:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-[540px] overflow-hidden lg:block"
        >
          <Image
            src="/images/gedung-gsg.png"
            alt=""
            fill
            priority
            sizes="100vw"
            className="scale-105 object-cover object-center opacity-35 blur-xl"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#17191B]/25 via-[#F4F5F2]/75 to-[#F4F5F2]" />
        </div>

        {/* White Editorial Sheet Frame (Full-width on mobile, framed sheet on desktop) */}
        <div className="relative mx-auto max-w-[1340px] bg-white lg:rounded-[28px] lg:border lg:border-[#E1E5E1] lg:shadow-[0_24px_70px_-24px_rgba(23,25,27,0.16)]">
          {/* Global Header */}
          <SiteHeader />

          {/* Single Main Content Landmark */}
          <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-18rem)]">
            {children}
          </main>

          {/* Campus Institutional Editorial Footer */}
          <footer className="mt-16 border-t border-[#E1E5E1] bg-white lg:rounded-b-[28px]">
            <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
              <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
                {/* Brand & Institution Info */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4F5F2] p-1.5 ring-1 ring-[#E1E5E1]">
                      <Image
                        src="/images/polinela-logo.png"
                        width={30}
                        height={30}
                        alt="Logo Politeknik Negeri Lampung"
                        className="h-auto w-auto object-contain"
                      />
                    </div>
                    <div>
                      <span className="text-base font-bold tracking-tight text-[#17191B]">VenueConnect</span>
                      <span className="block text-xs font-semibold text-[#245C4D]">Politeknik Negeri Lampung</span>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-[#626A6C]">
                    Layanan pencarian gedung, pemeriksaan jadwal ketersediaan (WIB), peminjaman internal sivitas akademika, serta pengajuan penyewaan ruang untuk umum.
                  </p>
                </div>

                {/* Quick Links */}
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#17191B]">Jelajahi Fasilitas</h2>
                  <ul className="mt-4 space-y-2.5 text-sm text-[#626A6C]">
                    <li>
                      <Link href="/gedung" className="hover:text-[#17191B] transition-colors">
                        Katalog Gedung &amp; Ruang
                      </Link>
                    </li>
                    <li>
                      <Link href="/jadwal" className="hover:text-[#17191B] transition-colors">
                        Kalender Ketersediaan Jadwal
                      </Link>
                    </li>
                    <li>
                      <Link href="/prosedur" className="hover:text-[#17191B] transition-colors">
                        Prosedur Peminjaman &amp; Sewa
                      </Link>
                    </li>
                    <li>
                      <Link href="/gedung?purpose=rental" className="hover:text-[#17191B] transition-colors">
                        Katalog Penyewaan Umum
                      </Link>
                    </li>
                  </ul>
                </div>

                {/* Help & Account */}
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#17191B]">Layanan &amp; Akses</h2>
                  <ul className="mt-4 space-y-2.5 text-sm text-[#626A6C]">
                    <li>
                      <Link href="/bantuan" className="hover:text-[#17191B] transition-colors">
                        Pusat Bantuan &amp; Panduan
                      </Link>
                    </li>
                    {process.env.NODE_ENV !== 'production' && (
                      <li>
                        <Link href="/jadwal/demo" className="hover:text-[#17191B] transition-colors">
                          Pratinjau Interaktif Kalender
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link href="/masuk" className="hover:text-[#17191B] transition-colors">
                        Masuk ke Akun Pemohon
                      </Link>
                    </li>
                    <li>
                      <Link href="/admin" className="hover:text-[#17191B] transition-colors">
                        Panel Administrasi Pengelola
                      </Link>
                    </li>
                  </ul>
                </div>

                {/* Campus Location & Service Notice */}
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#17191B]">Unit Pengelola</h2>
                  <ul className="mt-4 space-y-3 text-sm text-[#626A6C]">
                    <li className="flex items-start gap-2.5">
                      <MapPin size={16} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                      <span>Kampus Politeknik Negeri Lampung, Jl. Soekarno Hatta No. 10, Rajabasa, Bandar Lampung</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Clock size={16} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                      <span>Subbagian Rumah Tangga &amp; Unit Pengelola Sarana Prasarana</span>
                    </li>
                    <li className="flex items-start gap-2.5 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2] p-3 text-xs leading-relaxed text-[#626A6C]">
                      <Info size={15} className="mt-0.5 shrink-0 text-[#854D0E]" aria-hidden="true" />
                      <span>Kontak loket verifikasi dan jam layanan operasional ditampilkan setelah ditetapkan secara resmi oleh pengelola.</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Bottom Copyright & Disclaimer */}
              <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#E1E5E1] pt-6 text-xs text-[#626A6C] sm:flex-row">
                <p>© 2026 Politeknik Negeri Lampung · Layanan Peminjaman &amp; Penyewaan Fasilitas Kampus.</p>
                <div className="flex items-center gap-6">
                  <a
                    href="https://polinela.ac.id"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#17191B] hover:text-[#245C4D] transition-colors"
                  >
                    <span>Situs Resmi Polinela</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Floating AI Assistant Widget */}
      <AssistantWidget />
    </>
  );
}


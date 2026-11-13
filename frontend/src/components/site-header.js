"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import useSWR from 'swr';
import {
  Menu,
  X,
  Search,
  User,
  LogIn,
  LogOut,
  ArrowUpRight
} from 'lucide-react';

import NotificationNavLink from '@/components/notification-nav-link';
import { Button } from '@/components/ui/button';
import { getCurrentUser } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';
import { useSignOut } from '@/hooks/use-sign-out';
import { workspaceForRoles } from '@/lib/auth-navigation.mjs';

const NAV_LINKS = [
  { href: '/', label: 'Beranda' },
  { href: '/gedung', label: 'Katalog Gedung' },
  { href: '/jadwal', label: 'Kalender Jadwal' },
  { href: '/prosedur', label: 'Prosedur' },
  { href: '/bantuan', label: 'Bantuan' },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const { signOut, pending: signingOut, error: signOutError } = useSignOut('/');
  const { data: authSession } = authClient.useSession();
  const activeUserId = authSession?.user?.id || null;
  const { data: mePayload } = useSWR(
    activeUserId ? ['me-profile-session', activeUserId] : null,
    () => getCurrentUser(),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );
  const userRoles = Array.isArray(mePayload?.data?.roles) ? mePayload.data.roles : [];
  const accountWorkspaceHref = workspaceForRoles(userRoles);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
  }

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    }
    if (mobileMenuOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E1E5E1] bg-white/95 backdrop-blur-md shadow-2xs lg:rounded-t-[28px]">
      {signOutError && <p role="alert" className="bg-red-50 px-4 py-2 text-center text-sm text-red-800">{signOutError}</p>}
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand badge */}
        <Link
          href="/"
          className="group inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#17191B] py-1 pl-1.5 pr-3.5 text-white transition-colors hover:bg-[#245C4D]"
          aria-label="VenueConnect Polinela, kembali ke beranda"
        >
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white p-0.5">
            <Image
              src="/images/polinela-logo.png"
              width={22}
              height={22}
              alt="Logo Polinela"
              priority
              className="h-auto w-auto object-contain"
            />
          </span>
          <span className="whitespace-nowrap text-sm font-bold tracking-tight">
            VenueConnect
          </span>
          <span className="hidden whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90 sm:inline-block">
            Polinela
          </span>
        </Link>

        {/* Center: Clean Editorial Pill Navigation */}
        <nav aria-label="Navigasi Utama" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === '/'
                ? pathname === '/'
                : !link.href.startsWith('/#') && pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#17191B] text-white font-semibold'
                    : 'text-[#17191B] hover:bg-[#F4F5F2]'
                }`}
              >
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Minimal Action Icons + Primary Account CTA */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <Link
            href="/gedung"
            aria-label="Cari di katalog gedung"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E1E5E1] bg-white text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-[#F4F5F2]"
          >
            <Search size={16} aria-hidden="true" />
          </Link>

          {authSession?.user ? (
            <div className="flex items-center gap-2">
              <NotificationNavLink
                compact
                className="h-10 min-w-10 shrink-0 rounded-full border border-[#E1E5E1] bg-white px-2.5 text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-[#F4F5F2]"
              />
              <Link
                href={accountWorkspaceHref}
                title={authSession.user.name || 'Akun Saya'}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#17191B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
              >
                <User size={15} className="shrink-0" aria-hidden="true" />
                <span className="max-w-[165px] truncate">{authSession.user.name || 'Akun Saya'}</span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                aria-label="Keluar dari akun"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E1E5E1] bg-white px-3.5 text-xs font-semibold text-[#3B4042] transition-colors hover:border-[#17191B] hover:bg-[#F4F5F2] hover:text-[#17191B]"
              >
                <LogOut size={14} className="shrink-0" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#17191B] px-4.5 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
            >
              <LogIn size={15} className="shrink-0" aria-hidden="true" />
              <span>Masuk</span>
            </Link>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          {authSession?.user && (
            <NotificationNavLink
              compact
              className="h-11 min-w-11 min-h-11 shrink-0 rounded-full border border-[#E1E5E1] bg-white px-2.5 text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
            />
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Tutup navigasi mobile' : 'Buka navigasi mobile'}
            className="inline-flex min-h-11 min-w-11 h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E1E5E1] bg-white text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
          >
            {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="fixed inset-x-0 top-16 z-50 border-b border-[#E1E5E1] bg-white p-5 shadow-xl lg:hidden animate-slide-down"
        >
          <nav aria-label="Navigasi Menu Mobile" className="space-y-1.5">
            {NAV_LINKS.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : !link.href.startsWith('/#') && pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-11 items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#17191B] text-white'
                      : 'text-[#17191B] hover:bg-[#F4F5F2]'
                  }`}
                >
                  <span>{link.label}</span>
                  <ArrowUpRight size={16} className={isActive ? 'text-white/80' : 'text-[#626A6C]'} aria-hidden="true" />
                </Link>
              );
            })}

            <div className="mt-4 flex flex-col gap-2 border-t border-[#E1E5E1] pt-4">
              {authSession?.user ? (
                <>
                  <Button asChild variant="ink" className="w-full">
                    <Link href={accountWorkspaceHref} onClick={() => setMobileMenuOpen(false)}>
                      {accountWorkspaceHref === '/dashboard' ? 'Akun Saya' : 'Buka Panel Admin'}
                    </Link>
                  </Button>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <Button asChild variant="ink" className="w-full gap-2">
                  <Link href="/masuk" onClick={() => setMobileMenuOpen(false)}>
                    <LogIn size={16} aria-hidden="true" />
                    <span>Masuk ke Akun Pemohon</span>
                  </Link>
                </Button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

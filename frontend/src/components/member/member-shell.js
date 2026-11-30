'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import WorkspaceDrawer from '@/components/ui/workspace-drawer';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  LayoutDashboard,
  PlusCircle,
  Building2,
  CalendarDays,
  User,
  Bell,
  FileText,
  HelpCircle,
  ArrowUpRight,
  LogOut,
  LogIn,
  Menu,
  X,
  Clock
} from 'lucide-react';

import NotificationNavLink from '@/components/notification-nav-link';
import { getCurrentUser } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';
import { useSignOut } from '@/hooks/use-sign-out';
import { workspaceForRoles } from '@/lib/auth-navigation.mjs';

const EMPTY_ROLES = [];

const CATEGORY_BADGES = {
  MAHASISWA: 'Mahasiswa',
  DOSEN_PEGAWAI: 'Dosen & Teknisi',
  UMUM: 'Masyarakat Umum'
};

const CATEGORY_LABELS = {
  MAHASISWA: 'Sivitas Akademika (Mahasiswa)',
  DOSEN_PEGAWAI: 'Sivitas Akademika (Dosen & Teknisi)',
  UMUM: 'Masyarakat Umum'
};

function getMemberNavGroups(category) {
  const isRental = category === 'UMUM';
  return [
    {
      title: 'Utama',
      items: [
        {
          href: '/dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
          exact: true
        },
        {
          href: '/notifikasi',
          label: 'Notifikasi',
          icon: Bell
        }
      ]
    },
    {
      title: 'Pengajuan & Jadwal',
      items: [
        {
          href: '/dashboard/ajukan',
          label: isRental ? 'Ajukan Penyewaan' : 'Ajukan Peminjaman',
          icon: PlusCircle
        },
        {
          href: '/gedung',
          label: 'Katalog Gedung',
          icon: Building2,
          exact: true
        },
        {
          href: '/jadwal',
          label: 'Kalender Jadwal',
          icon: CalendarDays
        }
      ]
    },
    {
      title: 'Akun & Panduan',
      items: [
        {
          href: '/akun/profil',
          label: 'Profil & Identitas',
          icon: User
        },
        {
          href: '/prosedur',
          label: 'Prosedur Layanan',
          icon: FileText
        },
        {
          href: '/bantuan',
          label: 'Pusat Bantuan',
          icon: HelpCircle
        }
      ]
    }
  ];
}

function getActiveMemberMeta(pathname, category) {
  if (pathname.startsWith('/dashboard/ajukan')) {
    return {
      title: category === 'UMUM' ? 'Formulir Pengajuan Penyewaan Gedung' : 'Formulir Pengajuan Peminjaman Gedung',
      subtitle: category === 'UMUM'
        ? 'Penyewaan fasilitas umum sesuai tarif resmi Badan Layanan Umum (BLU)'
        : 'Peminjaman gedung kampus untuk kegiatan resmi civitas akademika Polinela'
    };
  }
  if (pathname === '/dashboard' || pathname === '/akun/pengajuan') {
    if (category === 'MAHASISWA') {
      return {
        title: 'Dashboard Sivitas Akademika (Mahasiswa)',
        subtitle: 'Peminjaman gedung internal kegiatan kemahasiswaan (Wajib KTM & Proposal PDF)'
      };
    }
    if (category === 'DOSEN_PEGAWAI') {
      return {
        title: 'Dashboard Sivitas Akademika (Dosen & Teknisi)',
        subtitle: 'Peminjaman gedung internal kegiatan akademik, jurusan, dan unit kerja'
      };
    }
    if (category === 'UMUM') {
      return {
        title: 'Dashboard Masyarakat Umum',
        subtitle: 'Penyewaan gedung eksternal sesuai tarif resmi Badan Layanan Umum (BLU)'
      };
    }
    return {
      title: 'Dashboard Pemohon',
      subtitle: 'Ringkasan pengajuan peminjaman, penyewaan, dan status verifikasi gedung'
    };
  }
  if (pathname.startsWith('/dashboard/') || pathname.startsWith('/akun/pengajuan/')) {
    return {
      title: 'Detail Pengajuan Gedung',
      subtitle: 'Rincian kegiatan, berkas permohonan, pembayaran, dan riwayat status'
    };
  }
  if (pathname.startsWith('/akun/profil')) {
    return {
      title: 'Profil & Identitas Akun',
      subtitle: 'Informasi akun terdaftar, kategori pemohon, dan hak akses layanan'
    };
  }
  if (pathname.startsWith('/notifikasi')) {
    return {
      title: 'Kotak Masuk Notifikasi',
      subtitle: 'Pemberitahuan perubahan status pengajuan, catatan revisi, dan pembayaran'
    };
  }
  return {
    title: 'Portal Pemohon',
    subtitle: 'VenueConnect Politeknik Negeri Lampung'
  };
}

export default function MemberShell({ children }) {
  const pathname = usePathname() || '/dashboard';
  const router = useRouter();
  const { signOut: handleSignOut, pending: signingOut, error: signOutError } = useSignOut('/');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const { data: authSession } = authClient.useSession();
  const activeUserId = authSession?.user?.id || null;

  const { data: mePayload } = useSWR(
    activeUserId ? ['me-profile-session', activeUserId] : null,
    () => getCurrentUser(),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  const user = mePayload?.data || null;
  const userRoles = Array.isArray(user?.roles) ? user.roles : EMPTY_ROLES;
  const category = user?.applicantCategory || user?.accountCategory || null;
  const badgeLabel = CATEGORY_BADGES[category] || 'Pemohon';
  const roleTitle = CATEGORY_LABELS[category] || user?.name || 'Pemohon Terdaftar';

  useEffect(() => {
    if (!userRoles.length || userRoles.includes('MEMBER')) return;
    const dest = workspaceForRoles(userRoles);
    if (dest && dest !== '/dashboard') {
      router.replace(dest);
    }
  }, [userRoles, router]);

  const navGroups = getMemberNavGroups(category);
  const activeMeta = getActiveMemberMeta(pathname, category);

  function isNavItemActive(item) {
    if (item.exact) {
      return pathname === item.href;
    }
    if (item.href === '/dashboard') {
      return (
        pathname === '/dashboard' ||
        (pathname.startsWith('/dashboard/') && !pathname.startsWith('/dashboard/ajukan')) ||
        pathname.startsWith('/akun/pengajuan')
      );
    }
    const baseHref = item.href.split('?')[0];
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
  }

  return (
    <div className="flex min-h-screen bg-[#F4F5F2] text-[#17191B]">
      {/* Desktop Dedicated Sidebar — Identical Architecture to OperatorShell */}
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col justify-between border-r border-[#17191B] bg-[#17191B] text-white lg:flex">
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Brand Header */}
          <div className="shrink-0 border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 p-1.5 ring-1 ring-white/15">
                <Image
                  src="/images/polinela-logo.png"
                  width={22}
                  height={22}
                  alt="Logo Politeknik Negeri Lampung"
                  className="h-auto w-auto object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold leading-tight tracking-tight text-white">
                  VenueConnect
                </p>
                <p className="mt-0.5 truncate text-[10px] leading-tight text-white/60">
                  Politeknik Negeri Lampung
                </p>
              </div>
            </div>
            <div className="mt-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#245C4D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
                <span>{badgeLabel}</span>
              </span>
            </div>
          </div>

          {/* Grouped Navigation */}
          <nav aria-label="Navigasi akun pemohon" className="flex-1 space-y-3.5 overflow-y-auto px-2.5 py-3.5">
            {navGroups.map((group) => (
              <div key={group.title}>
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-[0.1em] text-white/40">
                  {group.title}
                </p>
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isNavItemActive(item);
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={`group flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#245C4D] text-white shadow-xs'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <Icon
                          size={14}
                          className={active ? 'shrink-0 text-white' : 'shrink-0 text-white/55 group-hover:text-white'}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="shrink-0 space-y-2 border-t border-white/10 p-3">
          {authSession?.user ? (
            <div className="rounded-lg bg-white/5 px-2.5 py-2">
              <p className="truncate text-xs font-bold text-white">{user?.name || authSession.user.name || roleTitle}</p>
              <p className="truncate text-[10px] text-white/60">{user?.email || authSession.user.email}</p>
            </div>
          ) : null}
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="flex h-8 flex-1 items-center justify-between rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <span>Web Publik</span>
              <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
            {authSession?.user ? (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Keluar dari akun"
                title="Keluar dari akun"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/75 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
              >
                <LogOut size={13} aria-hidden="true" />
              </button>
            ) : (
              <Link
                href="/masuk"
                aria-label="Masuk ke akun"
                title="Masuk ke akun"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/75 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogIn size={13} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileDrawerOpen && (
        <WorkspaceDrawer id="workspace-mobile-menu" label="Menu ruang kerja" onDismiss={() => setMobileDrawerOpen(false)}>
            <div>
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 p-1">
                    <Image
                      src="/images/polinela-logo.png"
                      width={20}
                      height={20}
                      alt="Logo Polinela"
                      className="h-auto w-auto object-contain"
                    />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white">VenueConnect</span>
                    <span className="block text-[10px] text-white/60">{roleTitle}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-11 min-w-11 h-11 w-11 items-center justify-center rounded-xl p-2 text-white/70 hover:bg-white/10 hover:text-white"
                  aria-label="Tutup menu navigasi"
                >
                  <X size={20} />
                </button>
              </div>

              <nav aria-label="Navigasi pemohon mobile" className="space-y-3.5 overflow-y-auto px-3 py-3.5">
                {navGroups.map((group) => (
                  <div key={group.title}>
                    <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-white/40">
                      {group.title}
                    </p>
                    <div className="mt-1 space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isNavItemActive(item);
                        return (
                          <Link
                            key={item.label}
                            href={item.href}
                            onClick={() => setMobileDrawerOpen(false)}
                            className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                              active
                                ? 'bg-[#245C4D] text-white'
                                : 'text-white/75 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <Icon size={16} />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>

            <div className="border-t border-white/10 p-3 space-y-2.5">
              {authSession?.user ? (
                <div className="px-1">
                  <p className="truncate text-xs font-bold text-white">{user?.name || authSession.user.name || roleTitle}</p>
                  <p className="truncate text-[10px] text-white/60">{user?.email || authSession.user.email}</p>
                </div>
              ) : null}

              <div className="flex items-center gap-2">
                <Link
                  href="/"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-11 flex-1 items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <span>Web Publik</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>

                {authSession?.user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      handleSignOut();
                    }}
                    disabled={signingOut}
                    aria-label="Keluar dari akun"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-50"
                  >
                    <LogOut size={14} aria-hidden="true" />
                    <span>{signingOut ? 'Keluar…' : 'Keluar'}</span>
                  </button>
                ) : (
                  <Link
                    href="/masuk"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <LogIn size={14} aria-hidden="true" />
                    <span>Masuk</span>
                  </Link>
                )}
              </div>
            </div>
        </WorkspaceDrawer>
      )}

      {/* Main Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Dedicated Topbar — Identical to OperatorShell */}
        <header className="sticky top-0 z-30 border-b border-[#D9DFD9] bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex min-h-11 min-w-11 h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2] lg:hidden"
                aria-expanded={mobileDrawerOpen}
                aria-controls={mobileDrawerOpen ? "workspace-mobile-menu" : undefined}
                aria-haspopup="dialog"
                aria-label="Buka menu navigasi"
              >
                <Menu size={19} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    suppressHydrationWarning
                    className="truncate text-sm font-bold text-[#17191B] sm:text-[15px]"
                  >
                    {activeMeta.title}
                  </span>
                </div>
                <p
                  suppressHydrationWarning
                  className="hidden truncate text-[11px] text-[#626A6C] sm:block"
                >
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {authSession?.user && (
                <NotificationNavLink
                  href="/notifikasi"
                  iconSize={14}
                  className="h-9 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                />
              )}

              {authSession?.user && (
                <Link
                  href="/akun/profil"
                  className="hidden h-9 items-center gap-2 rounded-lg border border-[#D9DFD9] bg-[#F8F9F7] px-3 transition-colors hover:border-[#245C4D] md:inline-flex"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#245C4D]" />
                  <span className="max-w-[180px] truncate text-xs font-bold text-[#17191B]">
                    {user?.name || authSession.user.name || roleTitle}
                  </span>
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-6 lg:px-7">
          {signOutError && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {signOutError}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}


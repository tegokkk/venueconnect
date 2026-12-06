'use client';

import { useState } from 'react';
import Link from 'next/link';
import WorkspaceDrawer from '@/components/ui/workspace-drawer';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import useSWR from 'swr';
import {
  LayoutDashboard,
  ClipboardList,
  FileSpreadsheet,
  ReceiptText,
  CheckCircle2,
  CreditCard,
  Activity,
  CalendarDays,
  KeyRound,
  Building2,
  BarChart3,
  FileDown,
  History,
  Users,
  UserCheck,
  ArrowUpRight,
  LogOut,
  LogIn,
  ShieldAlert,
  Menu,
  X,
  Clock,
  Bell
} from 'lucide-react';

import NotificationNavLink from '@/components/notification-nav-link';
import { getCurrentUser } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';
import { useSignOut } from '@/hooks/use-sign-out';
import { canAccessOperatorPath, workspaceForRoles } from '@/lib/auth-navigation.mjs';

const OPERATOR_ROLES = ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'];

const ROLE_LABELS = {
  ADMIN: 'Pengelola Rumah Tangga',
  APPROVER: 'Pejabat Penyetuju',
  PAYMENT_VERIFIER: 'BLU (Badan Layanan Umum)',
  BUILDING_OFFICER: 'Penjaga Gedung'
};

const ROLE_BADGES = {
  ADMIN: 'Rumah Tangga',
  APPROVER: 'Approver',
  PAYMENT_VERIFIER: 'BLU',
  BUILDING_OFFICER: 'Penjaga'
};

const NAV_GROUPS = [
  {
    title: 'Utama',
    items: [
      {
        href: '/admin',
        label: 'Dashboard',
        icon: LayoutDashboard,
        exact: true,
        roles: ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']
      },
      {
        href: '/admin/notifikasi',
        label: 'Notifikasi',
        icon: Bell,
        roles: ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']
      }
    ]
  },
  {
    title: 'Pengajuan',
    items: [
      {
        href: '/admin/antrean',
        label: 'Antrean Pemeriksaan',
        icon: ClipboardList,
        roles: ['ADMIN']
      },
      {
        href: '/persetujuan',
        label: 'Antrean Persetujuan',
        icon: CheckCircle2,
        roles: ['ADMIN', 'APPROVER']
      },
      {
        href: '/admin/peminjaman',
        label: 'Peminjaman',
        icon: FileSpreadsheet,
        roles: ['ADMIN']
      },
      {
        href: '/admin/penyewaan',
        label: 'Penyewaan',
        icon: ReceiptText,
        roles: ['ADMIN', 'PAYMENT_VERIFIER']
      },
      {
        href: '/admin/pembayaran',
        label: 'Pembayaran BLU',
        icon: CreditCard,
        roles: ['PAYMENT_VERIFIER', 'ADMIN']
      }
    ]
  },
  {
    title: 'Operasional',
    items: [
      {
        href: '/admin/transaksi-aktif',
        label: 'Transaksi Aktif',
        icon: Activity,
        roles: ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']
      },
      {
        href: '/admin/jadwal',
        label: 'Jadwal & Blokir',
        icon: CalendarDays,
        roles: ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']
      },
      {
        href: '/admin/handover',
        label: 'Serah-Terima Kunci',
        icon: KeyRound,
        roles: ['ADMIN', 'BUILDING_OFFICER']
      }
    ]
  },
  {
    title: 'Analitik & Arsip',
    items: [
      {
        href: '/admin/rekap',
        label: 'Rekap PDF & Excel',
        icon: FileDown,
        roles: ['ADMIN']
      },
      {
        href: '/admin/trafik',
        label: 'Trafik Website',
        icon: BarChart3,
        roles: ['ADMIN']
      },
      {
        href: '/admin/riwayat',
        label: 'Riwayat',
        icon: History,
        roles: ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']
      }
    ]
  },
  {
    title: 'Master Data',
    items: [
      {
        href: '/admin/gedung',
        label: 'Gedung & Tarif',
        icon: Building2,
        roles: ['ADMIN', 'PAYMENT_VERIFIER']
      },
      {
        href: '/admin/verifikasi-akun',
        label: 'Verifikasi Akun',
        icon: UserCheck,
        roles: ['ADMIN']
      },
      {
        href: '/admin/penugasan',
        label: 'Penugasan & Akun',
        icon: Users,
        roles: ['ADMIN']
      }
    ]
  }
];

function getActivePageMeta(pathname, userRoles = []) {
  if (pathname === '/persetujuan') {
    return { title: 'Antrean Persetujuan', subtitle: 'Keputusan permohonan sesuai penugasan gedung' };
  }
  if (pathname === '/admin') {
    if (userRoles.includes('ADMIN')) {
      return { title: 'Dashboard Pengelola', subtitle: 'Pemeriksaan pengajuan, jadwal, dan pelaksanaan gedung' };
    }
    if (userRoles.includes('APPROVER')) {
      return { title: 'Dashboard Persetujuan', subtitle: 'Antrean permohonan gedung yang menunggu keputusan Anda' };
    }
    if (userRoles.includes('PAYMENT_VERIFIER')) {
      return { title: 'Dashboard BLU', subtitle: 'Penyewaan gedung, tarif layanan, dan verifikasi bukti bayar' };
    }
    if (userRoles.includes('BUILDING_OFFICER')) {
      return { title: 'Dashboard Penjaga Gedung', subtitle: 'Jadwal penggunaan dan serah-terima kunci' };
    }
    return { title: 'Dashboard Operasional', subtitle: 'Ringkasan antrean, jadwal, dan pelaksanaan gedung' };
  }
  if (pathname.startsWith('/admin/notifikasi')) {
    return { title: 'Notifikasi', subtitle: 'Pemberitahuan pengajuan, revisi berkas, dan pembayaran' };
  }
  if (pathname.startsWith('/admin/antrean')) {
    return { title: 'Antrean Pemeriksaan', subtitle: 'Daftar pengajuan peminjaman dan penyewaan yang perlu ditinjau' };
  }
  if (pathname.startsWith('/admin/rekap')) {
    return { title: 'Rekap PDF & Excel', subtitle: 'Unduh laporan rekapitulasi peminjaman per gedung atau seluruh gedung' };
  }
  if (pathname.startsWith('/admin/trafik')) {
    return { title: 'Trafik Website', subtitle: 'Statistik kunjungan halaman publik VenueConnect Polinela' };
  }
  if (pathname.startsWith('/admin/peminjaman')) {
    return { title: 'Pengajuan Peminjaman', subtitle: 'Peminjaman gedung internal sivitas akademika' };
  }
  if (pathname.startsWith('/admin/penyewaan')) {
    return { title: 'Pengajuan Penyewaan', subtitle: 'Penyewaan ruang umum dan verifikasi pembayaran' };
  }
  if (pathname.startsWith('/admin/pembayaran')) {
    return { title: 'Verifikasi Pembayaran', subtitle: 'Pemeriksaan bukti bayar sewa gedung BLU' };
  }
  if (pathname.startsWith('/admin/transaksi-aktif')) {
    return { title: 'Transaksi Aktif', subtitle: 'Pemantauan kegiatan terjadwal dan sedang berlangsung' };
  }
  if (pathname.startsWith('/admin/jadwal')) {
    return { title: 'Jadwal & Blokir Gedung', subtitle: 'Kalender ketersediaan ruang dan blokir pemeliharaan' };
  }
  if (pathname.startsWith('/admin/handover') || pathname.startsWith('/admin/pengembalian')) {
    return { title: 'Serah-Terima Kunci', subtitle: 'Pencatatan penyerahan, pengembalian kunci, dan kondisi ruang' };
  }
  if (pathname.startsWith('/admin/gedung')) {
    return { title: 'Data Gedung & Tarif', subtitle: 'Pengelolaan gedung, fasilitas, tarif sewa, dan blokir jadwal' };
  }
  if (pathname.startsWith('/admin/riwayat')) {
    return { title: 'Riwayat Penggunaan', subtitle: 'Arsip transaksi selesai, ditolak, dibatalkan, dan kedaluwarsa' };
  }
  if (pathname.startsWith('/admin/verifikasi-akun')) {
    return { title: 'Verifikasi Akun', subtitle: 'Persetujuan pendaftaran akun baru dan pemeriksaan berkas identitas' };
  }
  if (pathname.startsWith('/admin/penugasan')) {
    return { title: 'Penugasan & Akun', subtitle: 'Otorisasi akun institusi dan penugasan petugas gedung' };
  }
  if (pathname.startsWith('/admin/pengajuan/')) {
    return { title: 'Detail Pengajuan', subtitle: 'Pemeriksaan berkas, jadwal, pembayaran, dan riwayat status' };
  }
  return { title: 'Panel Administrasi', subtitle: 'VenueConnect Politeknik Negeri Lampung' };
}

export default function OperatorShell({ children }) {
  const pathname = usePathname() || '/admin';
  const { signOut: handleSignOut, pending: signingOut, error: signOutError } = useSignOut();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const { data: authSession, isPending: sessionLoading } = authClient.useSession();
  const activeSessionUserId = authSession?.user?.id || 'anonymous';

  const { data: mePayload, error: meError, isLoading: meLoading } = useSWR(
    authSession?.user ? ['operator-me-session', activeSessionUserId] : null,
    () => getCurrentUser(),
    { shouldRetryOnError: false }
  );

  const user = mePayload?.data || null;
  const userRoles = Array.isArray(user?.roles) ? user.roles : [];
  const hasOperatorRole = userRoles.some((r) => OPERATOR_ROLES.includes(r));
  const primaryRoleLabel =
    userRoles.map((r) => ROLE_LABELS[r]).find(Boolean) || 'Petugas';
  const primaryRoleBadge =
    userRoles.map((r) => ROLE_BADGES[r]).find(Boolean) || 'Admin';

  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => (!item.roles || item.roles.some((r) => userRoles.includes(r))) && canAccessOperatorPath(item.href, userRoles)
    )
  })).filter((group) => group.items.length > 0);

  const activeMeta = getActivePageMeta(pathname, userRoles);

  function isNavItemActive(item) {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  const isGated =
    sessionLoading ||
    meLoading ||
    !authSession?.user ||
    Boolean(meError) ||
    !user ||
    !hasOperatorRole ||
    !canAccessOperatorPath(pathname, userRoles);

  return (
    <div className="flex min-h-screen bg-[#F4F5F2] text-[#17191B]">
      {/* Desktop Dedicated Sidebar */}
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
                <span>{primaryRoleBadge}</span>
              </span>
            </div>
          </div>

          {/* Grouped Navigation */}
          <nav aria-label="Navigasi panel admin" className="flex-1 space-y-3.5 overflow-y-auto px-2.5 py-3.5">
            {visibleNavGroups.map((group) => (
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
                        key={item.href}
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
        <div className="shrink-0 border-t border-white/10 p-3 space-y-2">
          {user && (
            <div className="rounded-lg bg-white/5 px-2.5 py-2">
              <p className="truncate text-xs font-bold text-white">{user.name || primaryRoleLabel}</p>
              <p className="truncate text-[10px] text-white/60">{user.email}</p>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="flex h-8 flex-1 items-center justify-between rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <span>Web Publik</span>
              <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Keluar dari sesi petugas"
                title="Keluar dari sesi petugas"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/75 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
              >
                <LogOut size={13} aria-hidden="true" />
              </button>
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
                    <span className="block text-[10px] text-white/60">Panel Admin</span>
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

              <nav aria-label="Navigasi admin mobile" className="space-y-3.5 overflow-y-auto px-3 py-3.5 max-h-[calc(100vh-9rem)]">
                {visibleNavGroups.map((group) => (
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
                            key={item.href}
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
              {user ? (
                <div className="px-1">
                  <p className="truncate text-xs font-bold text-white">{user.name || primaryRoleLabel}</p>
                  <p className="truncate text-[10px] text-white/60">{user.email}</p>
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

                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      handleSignOut();
                    }}
                    disabled={signingOut}
                    aria-label="Keluar dari sesi petugas"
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
        {/* Dedicated Admin Topbar */}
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
                aria-label="Buka menu panel admin"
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
              {user && (
                <NotificationNavLink
                  href="/admin/notifikasi"
                  iconSize={14}
                  className="h-9 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                />
              )}

              {user && (
                <div className="hidden h-9 items-center gap-2 rounded-lg border border-[#D9DFD9] bg-[#F8F9F7] px-3 md:inline-flex">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#245C4D]" />
                  <span className="text-xs font-bold text-[#17191B]">
                    {user.name || primaryRoleLabel}
                  </span>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-6 lg:px-7">
          {signOutError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{signOutError}</p>}
          {sessionLoading || meLoading ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-2xl border border-[#E1E5E1] bg-white" />
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div key={item} className="h-24 animate-pulse rounded-2xl border border-[#E1E5E1] bg-white" />
                ))}
              </div>
              <div className="h-80 animate-pulse rounded-2xl border border-[#E1E5E1] bg-white" />
            </div>
          ) : !authSession?.user || meError?.status === 401 ? (
            <div className="mx-auto my-12 max-w-lg rounded-2xl border border-[#D9DFD9] bg-white p-6 text-center shadow-xs sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F2EE] text-[#245C4D]">
                <LogIn size={22} />
              </div>
              <h1 className="mt-4 text-lg font-bold text-[#17191B]">Autentikasi Petugas Diperlukan</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
                Silakan masuk dengan akun Pengelola Rumah Tangga, BLU, atau Penjaga Gedung.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/masuk?redirect=${encodeURIComponent(pathname)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#17191B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <LogIn size={14} />
                  <span>Masuk Akun Petugas</span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DFD9] bg-white px-4 py-2.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <span>Halaman Utama</span>
                </Link>
              </div>
            </div>
          ) : meError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800">
              <p>Akses akun belum dapat diverifikasi.</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-3 rounded-lg border px-4 py-2">Coba lagi</button>
            </div>
          ) : !user || !hasOperatorRole || !canAccessOperatorPath(pathname, userRoles) ? (
            <div className="mx-auto my-12 max-w-lg rounded-2xl border border-[#F2C9C4] bg-white p-6 text-center shadow-xs sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECEB] text-[#B42318]">
                <ShieldAlert size={22} />
              </div>
              <h1 className="mt-4 text-lg font-bold text-[#17191B]">Akses Terbatas</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
                Akun <strong>{user?.email}</strong> tidak memiliki izin untuk halaman ini.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={workspaceForRoles(userRoles)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#17191B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <span>Buka Ruang Kerja Saya</span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DFD9] bg-white px-4 py-2.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <span>Halaman Utama</span>
                </Link>
              </div>
            </div>
          ) : null}

          {!isGated && children}
        </main>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  LayoutDashboard,
  FileSpreadsheet,
  ReceiptText,
  CheckCircle2,
  CreditCard,
  Activity,
  CalendarDays,
  KeyRound,
  Building2,
  History,
  Users,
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

const OPERATOR_ROLES = ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'];

const ROLE_LABELS = {
  ADMIN: 'Pengelola (Rumah Tangga)',
  APPROVER: 'Pengelola (Rumah Tangga)',
  PAYMENT_VERIFIER: 'BLU (Badan Layanan Umum)',
  BUILDING_OFFICER: 'Penjaga Gedung'
};

const NAV_GROUPS = [
  {
    title: 'Pusat Kendali',
    items: [
      {
        href: '/admin',
        label: 'Dashboard Operasional',
        icon: LayoutDashboard,
        exact: true,
        roles: ['ADMIN']
      },
      {
        href: '/admin/notifikasi',
        label: 'Kotak Masuk Notifikasi',
        icon: Bell,
        roles: ['ADMIN', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']
      }
    ]
  },
  {
    title: 'Pengajuan Masuk',
    items: [
      {
        href: '/admin/peminjaman',
        label: 'Pengajuan Peminjaman',
        badge: 'Internal',
        icon: FileSpreadsheet,
        roles: ['ADMIN']
      },
      {
        href: '/admin/penyewaan',
        label: 'Pengajuan Penyewaan',
        badge: 'Sewa',
        icon: ReceiptText,
        roles: ['ADMIN']
      },
      {
        href: '/persetujuan',
        label: 'Verifikasi Pengajuan',
        icon: CheckCircle2,
        roles: ['ADMIN']
      },
      {
        href: '/admin/pembayaran',
        label: 'Verifikasi Pembayaran BLU',
        icon: CreditCard,
        roles: ['PAYMENT_VERIFIER', 'ADMIN']
      }
    ]
  },
  {
    title: 'Pelaksanaan & Jadwal',
    items: [
      {
        href: '/admin/transaksi-aktif',
        label: 'Transaksi Aktif',
        icon: Activity,
        roles: ['ADMIN']
      },
      {
        href: '/admin/jadwal',
        label: 'Jadwal & Ketersediaan',
        icon: CalendarDays,
        roles: ['ADMIN', 'BUILDING_OFFICER']
      },
      {
        href: '/admin/handover',
        label: 'Penyerahan & Pengembalian',
        icon: KeyRound,
        roles: ['ADMIN', 'BUILDING_OFFICER']
      }
    ]
  },
  {
    title: 'Master & Laporan',
    items: [
      {
        href: '/admin/gedung',
        label: 'Data Gedung & Tarif',
        icon: Building2,
        roles: ['ADMIN', 'PAYMENT_VERIFIER']
      },
      {
        href: '/admin/riwayat',
        label: 'Riwayat Penggunaan',
        icon: History,
        roles: ['ADMIN', 'BUILDING_OFFICER']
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

function getActivePageMeta(pathname) {
  if (pathname === '/admin') {
    return { title: 'Dashboard Operasional', subtitle: 'Pusat kendali peminjaman & penyewaan gedung' };
  }
  if (pathname.startsWith('/admin/notifikasi')) {
    return { title: 'Kotak Masuk Notifikasi', subtitle: 'Pemberitahuan pengajuan baru, revisi berkas, dan pembayaran' };
  }
  if (pathname.startsWith('/admin/peminjaman')) {
    return { title: 'Pengajuan Peminjaman', subtitle: 'Pengelolaan peminjaman internal sivitas akademika' };
  }
  if (pathname.startsWith('/admin/penyewaan')) {
    return { title: 'Pengajuan Penyewaan', subtitle: 'Pengelolaan sewa komersial, tarif, dan status pembayaran' };
  }
  if (pathname.startsWith('/persetujuan')) {
    return { title: 'Persetujuan Berkas', subtitle: 'Keputusan persetujuan atau penolakan pengajuan' };
  }
  if (pathname.startsWith('/admin/pembayaran')) {
    return { title: 'Verifikasi Pembayaran', subtitle: 'Pemeriksaan bukti bayar penyewaan ruang' };
  }
  if (pathname.startsWith('/admin/transaksi-aktif')) {
    return { title: 'Transaksi Aktif', subtitle: 'Pemantauan peminjaman & penyewaan yang sedang berjalan' };
  }
  if (pathname.startsWith('/admin/jadwal')) {
    return { title: 'Jadwal & Ketersediaan', subtitle: 'Kalender operasional gedung & pemblokiran jadwal' };
  }
  if (pathname.startsWith('/admin/handover') || pathname.startsWith('/admin/pengembalian')) {
    return { title: 'Penyerahan & Pengembalian', subtitle: 'Pencatatan serah-terima kunci, kondisi ruang, dan penyelesaian' };
  }
  if (pathname.startsWith('/admin/gedung')) {
    return { title: 'Data Gedung & Fasilitas', subtitle: 'Master gedung, kapasitas, fasilitas, dan tarif sewa' };
  }
  if (pathname.startsWith('/admin/riwayat')) {
    return { title: 'Riwayat & Laporan', subtitle: 'Arsip transaksi selesai, ditolak, dibatalkan, dan log audit' };
  }
  if (pathname.startsWith('/admin/penugasan')) {
    return { title: 'Penugasan & Akun', subtitle: 'Otorisasi akun sivitas & penugasan petugas gedung' };
  }
  if (pathname.startsWith('/admin/pengajuan/')) {
    return { title: 'Pemeriksaan Detail Pengajuan', subtitle: 'Tinjauan berkas, jadwal, pembayaran, dan riwayat status' };
  }
  return { title: 'Panel Administrasi', subtitle: 'Subbagian Rumah Tangga Politeknik Negeri Lampung' };
}

export default function OperatorLayout({ children }) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const { data: authSession } = authClient.useSession();
  const activeSessionUserId = authSession?.user?.id || 'anonymous';

  const { data: mePayload, error: meError, isLoading: meLoading } = useSWR(
    ['operator-me-session', activeSessionUserId],
    () => getCurrentUser(),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  const user = mePayload?.data || null;
  const userRoles = Array.isArray(user?.roles) ? user.roles : [];
  const hasOperatorRole = userRoles.some((r) => OPERATOR_ROLES.includes(r));
  const primaryRoleLabel =
    userRoles.map((r) => ROLE_LABELS[r]).find(Boolean) || 'Petugas Operasional';

  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.roles || !userRoles.length || item.roles.some((r) => userRoles.includes(r))
    )
  })).filter((group) => group.items.length > 0);

  const activeMeta = getActivePageMeta(pathname);

  async function handleSignOut() {
    await authClient.signOut();
    setMobileDrawerOpen(false);
    router.replace('/masuk');
    router.refresh();
  }

  function isNavItemActive(item) {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return (
    <div className="flex min-h-screen bg-[#F4F5F2] text-[#17191B]">
      {/* Desktop Dedicated Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-[#17191B] bg-[#17191B] text-white lg:flex">
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Brand Header */}
          <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-white/10 px-4">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 p-1.5 ring-1 ring-white/15">
              <Image
                src="/images/polinela-logo.png"
                width={22}
                height={22}
                alt="Logo Politeknik Negeri Lampung"
                className="h-auto w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-bold tracking-tight text-white">VenueConnect</span>
                <span className="rounded bg-[#245C4D] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  Admin
                </span>
              </div>
              <p className="truncate text-[10px] text-white/60">Panel Rumah Tangga Polinela</p>
            </div>
          </div>

          {/* Grouped Navigation */}
          <nav aria-label="Navigasi panel admin" className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3.5">
            {visibleNavGroups.map((group) => (
              <div key={group.title}>
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/45">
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
                        className={`group flex h-8 items-center justify-between rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#245C4D] text-white shadow-xs'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2 truncate">
                          <Icon
                            size={14}
                            className={active ? 'shrink-0 text-white' : 'shrink-0 text-white/55 group-hover:text-white'}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={`ml-1.5 shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-white/10 text-white/70'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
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
              <p className="truncate text-xs font-bold text-white">{user.name || user.email}</p>
              <p className="truncate text-[10px] text-emerald-300 font-medium">{primaryRoleLabel}</p>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="flex h-8 flex-1 items-center justify-between rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <span>Halaman Utama</span>
              <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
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
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between bg-[#17191B] text-white shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 p-1">
                    <Image
                      src="/images/polinela-logo.png"
                      width={22}
                      height={22}
                      alt="Logo Polinela"
                      className="h-auto w-auto object-contain"
                    />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white">Panel Admin</span>
                    <span className="block text-[10px] text-white/60">VenueConnect Polinela</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                  aria-label="Tutup menu navigasi"
                >
                  <X size={18} />
                </button>
              </div>

              <nav aria-label="Navigasi admin mobile" className="space-y-4 overflow-y-auto px-3 py-4 max-h-[calc(100vh-9rem)]">
                {visibleNavGroups.map((group) => (
                  <div key={group.title}>
                    <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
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
                            onClick={() => setMobileDrawerOpen(false)}
                            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold ${
                              active
                                ? 'bg-[#245C4D] text-white'
                                : 'text-white/75 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Icon size={15} />
                              <span>{item.label}</span>
                            </span>
                            {item.badge && (
                              <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>

            <div className="border-t border-white/10 p-3">
              <Link
                href="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white"
              >
                <span>Kembali ke Halaman Utama</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </aside>
        </div>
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
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2] lg:hidden"
                aria-label="Buka menu panel admin"
              >
                <Menu size={17} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-[#17191B] sm:text-[15px]">
                    {activeMeta.title}
                  </span>
                  <span className="hidden rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 py-0.5 text-[10px] font-bold text-[#173B32] sm:inline-flex items-center gap-1">
                    <Clock size={10} aria-hidden="true" />
                    <span>WIB (UTC+7)</span>
                  </span>
                </div>
                <p className="hidden truncate text-[11px] text-[#626A6C] sm:block">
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
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-bold text-[#17191B]">{user.name || user.email}</span>
                    <span className="text-[#D9DFD9]">·</span>
                    <span className="text-[11px] font-semibold text-[#245C4D]">{primaryRoleLabel}</span>
                  </div>
                </div>
              )}

              <Link
                href="/"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-[#F4F5F2]"
              >
                <span className="hidden sm:inline">Lihat Web Publik</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-7">
          {meLoading ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-2xl border border-[#E1E5E1] bg-white" />
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div key={item} className="h-24 animate-pulse rounded-2xl border border-[#E1E5E1] bg-white" />
                ))}
              </div>
              <div className="h-80 animate-pulse rounded-2xl border border-[#E1E5E1] bg-white" />
            </div>
          ) : meError?.status === 401 ? (
            <div className="mx-auto my-12 max-w-lg rounded-2xl border border-[#D9DFD9] bg-white p-6 text-center shadow-xs sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F2EE] text-[#245C4D]">
                <LogIn size={22} />
              </div>
              <h1 className="mt-4 text-lg font-bold text-[#17191B]">Autentikasi Petugas Diperlukan</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
                Panel administrasi ini khusus untuk pengelola Subbagian Rumah Tangga, Pejabat Penyetuju, Verifikator Pembayaran, dan Petugas Gedung Politeknik Negeri Lampung.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/masuk"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#17191B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <LogIn size={14} />
                  <span>Masuk Akun Petugas</span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DFD9] bg-white px-4 py-2.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <span>Kembali ke Halaman Utama</span>
                </Link>
              </div>
            </div>
          ) : user && !hasOperatorRole ? (
            <div className="mx-auto my-12 max-w-lg rounded-2xl border border-[#F2C9C4] bg-white p-6 text-center shadow-xs sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECEB] text-[#B42318]">
                <ShieldAlert size={22} />
              </div>
              <h1 className="mt-4 text-lg font-bold text-[#17191B]">Akses Terbatas untuk Petugas Operasional</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
                Akun <strong>{user.email}</strong> terdaftar sebagai pemohon (Member) dan tidak memiliki izin untuk mengakses ruang kerja administrasi.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#17191B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <span>Buka Dashboard Pemohon</span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DFD9] bg-white px-4 py-2.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <span>Halaman Utama</span>
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  LayoutDashboard,
  PlusCircle,
  User,
  Building2,
  CalendarDays
} from 'lucide-react';
import NotificationNavLink from '@/components/notification-nav-link';
import { getCurrentUser } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';

const MEMBER_LINKS = [
  { href: '/dashboard', label: 'Pengajuan Saya', icon: LayoutDashboard },
  { href: '/gedung', label: 'Ajukan Penggunaan', icon: PlusCircle },
  { href: '/akun/profil', label: 'Profil & Akun', icon: User },
];

export default function MemberLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: authSession } = authClient.useSession();
  const activeUserId = authSession?.user?.id || null;
  const { data: mePayload } = useSWR(
    activeUserId ? ['me-profile-session', activeUserId] : null,
    () => getCurrentUser(),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  useEffect(() => {
    const roles = Array.isArray(mePayload?.data?.roles) ? mePayload.data.roles : [];
    if (!roles.length || roles.includes('MEMBER')) return;
    if (roles.includes('ADMIN')) {
      router.replace('/admin');
    } else if (roles.includes('APPROVER')) {
      router.replace('/persetujuan');
    } else if (roles.includes('PAYMENT_VERIFIER')) {
      router.replace('/admin/pembayaran');
    } else if (roles.includes('BUILDING_OFFICER')) {
      router.replace('/admin/handover');
    }
  }, [mePayload, router]);

  return (
    <div className="flex min-h-[82vh] flex-col bg-[#F4F5F2]/55 md:flex-row">
      {/* Sidebar Nav */}
      <aside className="border-b border-[#E1E5E1] bg-white md:w-68 md:shrink-0 md:border-b-0 md:border-r">
        {/* Brand Context */}
        <div className="border-b border-[#E1E5E1] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4F5F2] p-1.5 ring-1 ring-[#E1E5E1]">
              <Image
                src="/images/polinela-logo.png"
                width={28}
                height={28}
                alt="Logo Politeknik Negeri Lampung"
                className="object-contain"
              />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-[#17191B]">Portal Pemohon</span>
              <span className="block text-xs font-medium text-[#626A6C]">Polinela VenueConnect</span>
            </div>
          </div>
        </div>

        {/* Links */}
        <nav aria-label="Navigasi akun pemohon" className="flex gap-1.5 overflow-x-auto p-3 md:flex-col md:overflow-visible md:p-4">
          {MEMBER_LINKS.map(({ href, label, icon: IconComponent }) => {
            const isActive =
              pathname === href ||
              (href === '/dashboard' && pathname.startsWith('/dashboard/')) ||
              (href === '/dashboard' && pathname.startsWith('/akun/pengajuan')) ||
              (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#17191B] text-white'
                    : 'text-[#3B4042] hover:bg-[#F4F5F2] hover:text-[#17191B]'
                }`}
              >
                <IconComponent size={17} className={isActive ? 'text-white' : 'text-[#626A6C]'} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}

          <div className="my-2 hidden h-px bg-[#E1E5E1] md:block" aria-hidden="true" />

          <div className="flex shrink-0 items-center">
            <NotificationNavLink className="w-full justify-start rounded-full px-4 py-2.5 text-sm font-semibold text-[#3B4042] hover:bg-[#F4F5F2] hover:text-[#17191B]" />
          </div>

          <div className="my-2 hidden h-px bg-[#E1E5E1] md:block" aria-hidden="true" />

          <Link
            href="/gedung"
            className="hidden min-h-11 items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium text-[#626A6C] hover:bg-[#F4F5F2] hover:text-[#17191B] md:flex"
          >
            <Building2 size={16} aria-hidden="true" />
            <span>Katalog Gedung</span>
          </Link>

          <Link
            href="/jadwal"
            className="hidden min-h-11 items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium text-[#626A6C] hover:bg-[#F4F5F2] hover:text-[#17191B] md:flex"
          >
            <CalendarDays size={16} aria-hidden="true" />
            <span>Kalender Jadwal</span>
          </Link>
        </nav>
      </aside>

      {/* Content Area */}
      <div className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        {children}
      </div>
    </div>
  );
}

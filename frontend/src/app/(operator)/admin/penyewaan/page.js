'use client';

import Link from 'next/link';
import { CreditCard, ArrowUpRight } from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';
import useSWR from 'swr';
import { getCurrentUser } from '@/lib/api-client';
import { useDashboardSession } from '@/hooks/use-dashboard-session';
import { canAccessOperatorPath } from '@/lib/auth-navigation.mjs';

const RENTAL_QUICK_TABS = [
  {
    id: 'ALL_RENTAL',
    label: 'Semua',
    status: '',
    statusGroup: 'ALL'
  },
  {
    id: 'QUEUE_RENTAL',
    label: 'Perlu Tindakan',
    status: '',
    statusGroup: 'QUEUE'
  },
  {
    id: 'AWAITING_PAYMENT',
    label: 'Tunggu Bayar',
    status: 'AWAITING_PAYMENT',
    statusGroup: 'ALL'
  },
  {
    id: 'CONFIRMED_RENTAL',
    label: 'Lunas & Aktif',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE'
  },
  {
    id: 'HISTORY_RENTAL',
    label: 'Riwayat',
    status: '',
    statusGroup: 'HISTORY'
  }
];

export default function AdminPenyewaanPage() {
  const { scope } = useDashboardSession();
  const { data } = useSWR(scope ? ['me-profile-session', scope] : null, getCurrentUser);
  const canVerify = canAccessOperatorPath('/admin/pembayaran', data?.data?.roles);

  return (
    <div className="space-y-4">
      {canVerify && (
        <div className="flex items-center justify-between rounded-xl border border-[#D9DFD9] bg-white px-4 py-2.5 text-xs">
          <span className="text-[#505759]">Akun Anda memiliki izin verifikasi bukti pembayaran sewa BLU.</span>
          <Link
            href="/admin/pembayaran"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#245C4D] px-3 font-semibold text-white transition-colors hover:bg-[#173B32]"
          >
            <CreditCard size={13} />
            <span>Verifikasi Pembayaran</span>
          </Link>
        </div>
      )}

      <AdminBookingsManager
        title="Daftar Penyewaan Umum"
        defaultBookingType="RENTAL"
        lockedBookingType={true}
        defaultStatusGroup="ALL"
        showPaymentColumn={true}
        showHandoverColumn={true}
        quickFilterTabs={RENTAL_QUICK_TABS}
      />
    </div>
  );
}

'use client';

import Link from 'next/link';
import { KeyRound, CalendarDays } from 'lucide-react';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';

const LOAN_QUICK_TABS = [
  {
    id: 'ALL_INTERNAL',
    label: 'Semua',
    status: '',
    statusGroup: 'ALL',
    category: ''
  },
  {
    id: 'QUEUE_INTERNAL',
    label: 'Perlu Tindakan',
    status: '',
    statusGroup: 'QUEUE',
    category: ''
  },
  {
    id: 'REVISION',
    label: 'Tunggu Revisi',
    status: 'REVISION_REQUESTED',
    statusGroup: 'ALL',
    category: ''
  },
  {
    id: 'ACTIVE_INTERNAL',
    label: 'Aktif',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    category: ''
  }
];

export default function AdminPeminjamanContent() {
  return (
    <div className="space-y-4">
      <AdminBookingsManager
        title="Daftar Peminjaman Internal"
        defaultBookingType="INTERNAL"
        lockedBookingType={true}
        defaultStatusGroup="ALL"
        showPaymentColumn={false}
        showHandoverColumn={true}
        quickFilterTabs={LOAN_QUICK_TABS}
      />
    </div>
  );
}

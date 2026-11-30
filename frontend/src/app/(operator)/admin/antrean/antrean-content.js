'use client';

import AdminBookingsManager from '@/components/admin/admin-bookings-manager';

const QUEUE_TABS = [
  {
    id: 'QUEUE',
    label: 'Perlu Tindakan',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: ''
  },
  {
    id: 'INTERNAL_QUEUE',
    label: 'Peminjaman',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: 'INTERNAL'
  },
  {
    id: 'RENTAL_QUEUE',
    label: 'Penyewaan',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: 'RENTAL'
  },
  {
    id: 'ACTIVE',
    label: 'Aktif / Terjadwal',
    status: '',
    statusGroup: 'ACTIVE',
    bookingType: ''
  },
  {
    id: 'ALL',
    label: 'Semua',
    status: '',
    statusGroup: 'ALL',
    bookingType: ''
  }
];

export default function AdminAntreanContent() {
  return (
    <div className="space-y-4">
      <AdminBookingsManager
        title="Daftar Pengajuan Perlu Diperiksa"
        subtitle="Kelola antrean pengajuan peminjaman internal dan penyewaan umum dalam satu halaman."
        defaultStatusGroup="QUEUE"
        defaultBookingType=""
        showPaymentColumn={true}
        showHandoverColumn={true}
        quickFilterTabs={QUEUE_TABS}
      />
    </div>
  );
}

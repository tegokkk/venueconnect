'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { canAccessOperatorPath } from '@/lib/auth-navigation.mjs';
import ApprovalQueue from '@/components/admin/approval-queue';
import PaymentPanel from '@/app/(operator)/admin/pembayaran/payment-panel';
import UsagePanel from '@/app/(operator)/admin/gedung/usage-panel';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import idLocale from '@fullcalendar/react/locales/id';
import {
  ClipboardList,
  Activity,
  KeyRound,
  Clock,
  AlertTriangle,
  CreditCard,
  FileSpreadsheet,
  ReceiptText,
  CalendarDays,
  ArrowUpRight,
  CheckCircle2,
  Building2,
  History,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

import StatusBadge from '@/components/booking/status-badge';
import AdminBookingsManager from '@/components/admin/admin-bookings-manager';
import TrafficPanel from '@/components/admin/traffic-panel';
import { getAdminBookingSummary, getAdminBookings, getCurrentUser } from '@/lib/api-client';
import { STATUS_LABELS, formatWibDateTime } from '@/lib/booking-constants';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function toWibCalendarDate(isoString) {
  const timestamp = new Date(isoString).getTime();
  if (!Number.isFinite(timestamp)) return isoString;
  return new Date(timestamp + WIB_OFFSET_MS).toISOString().slice(0, 19);
}

function getEventPalette(booking) {
  if (booking.status === 'CONFIRMED' || booking.status === 'COMPLETED') {
    return booking.bookingType === 'RENTAL'
      ? { bg: '#FEF3C7', border: '#D97706', text: '#92400E' }
      : { bg: '#E8F2EE', border: '#245C4D', text: '#173B32' };
  }
  if (booking.status === 'AWAITING_PAYMENT') {
    return { bg: '#DBEAFE', border: '#2563EB', text: '#1E40AF' };
  }
  return { bg: '#F3F4F6', border: '#6B7280', text: '#1F2937' };
}

const QUICK_TABS = [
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

const BLU_QUICK_TABS = [
  {
    id: 'AWAITING_PAYMENT',
    label: 'Tunggu Bayar / Verifikasi',
    status: 'AWAITING_PAYMENT',
    statusGroup: 'QUEUE',
    bookingType: 'RENTAL'
  },
  {
    id: 'RENTAL_QUEUE',
    label: 'Antrean Penyewaan',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: 'RENTAL'
  },
  {
    id: 'CONFIRMED_RENTAL',
    label: 'Lunas / Terjadwal',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    bookingType: 'RENTAL'
  },
  {
    id: 'ALL_RENTAL',
    label: 'Semua Penyewaan',
    status: '',
    statusGroup: 'ALL',
    bookingType: 'RENTAL'
  }
];

const OFFICER_QUICK_TABS = [
  {
    id: 'ACTIVE',
    label: 'Terjadwal & Berlangsung',
    status: '',
    statusGroup: 'ACTIVE',
    bookingType: '',
    handoverStage: ''
  },
  {
    id: 'WAITING_HANDOVER',
    label: 'Belum Ambil Kunci',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    bookingType: '',
    handoverStage: 'WAITING_HANDOVER'
  },
  {
    id: 'IN_USE',
    label: 'Sedang Digunakan',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    bookingType: '',
    handoverStage: 'IN_USE'
  },
  {
    id: 'OVERDUE',
    label: 'Melewati Jadwal',
    status: 'CONFIRMED',
    statusGroup: 'ACTIVE',
    bookingType: '',
    handoverStage: 'OVERDUE'
  },
  {
    id: 'HISTORY',
    label: 'Selesai / Riwayat',
    status: '',
    statusGroup: 'HISTORY',
    bookingType: '',
    handoverStage: ''
  }
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const calendarRef = useRef(null);
  const [calendarView, setCalendarView] = useState('dayGridMonth');
  const [calendarTitle, setCalendarTitle] = useState('');
  const [calRange, setCalRange] = useState({ startDate: '', endDate: '' });
  const [radarTab, setRadarTab] = useState('ACTIVITY');

  const { data: mePayload } = useSWR('admin-dashboard-me', getCurrentUser, {
    shouldRetryOnError: false,
    revalidateOnFocus: false
  });
  const userRoles = Array.isArray(mePayload?.data?.roles) ? mePayload.data.roles : [];
  const isAdmin = userRoles.includes('ADMIN');
  const isBlu = !isAdmin && userRoles.includes('PAYMENT_VERIFIER');
  const isOfficer = !isAdmin && userRoles.includes('BUILDING_OFFICER');
  const isApprover = !isAdmin && !isBlu && !isOfficer && userRoles.includes('APPROVER');

  const {
    data: summaryPayload,
    isLoading: summaryLoading,
    mutate: mutateSummary
  } = useSWR('admin-booking-summary', getAdminBookingSummary);

  const { data: calendarPayload } = useSWR(
    ['admin-dashboard-calendar', calRange.startDate, calRange.endDate],
    () =>
      getAdminBookings({
        page: 1,
        pageSize: 80,
        statusGroup: 'CALENDAR',
        startDate: calRange.startDate || undefined,
        endDate: calRange.endDate || undefined,
        sort: 'startsAt_asc'
      })
  );

  const summary = summaryPayload?.data || {
    total: 0,
    byStatus: {},
    byType: {},
    needsActionCount: 0,
    activeTransactionsCount: 0,
    handoverTodayCount: 0,
    inUseCount: 0,
    overdueReturnCount: 0,
    upcomingBookings: [],
    attentionBookings: [],
    recentActivity: []
  };

  const byStatus = summary.byStatus || {};
  const byType = summary.byType || {};

  const calendarEvents = useMemo(() => {
    const rows = calendarPayload?.data || [];
    return rows.map((b) => {
      const palette = getEventPalette(b);
      const prefix = b.bookingType === 'RENTAL' ? '[Sewa]' : '[Pinjam]';
      const buildingTag = b.building?.name ? `${b.building.name}: ` : '';
      return {
        id: b.id,
        title: `${prefix} ${buildingTag}${b.eventName}`,
        start: toWibCalendarDate(b.startsAt),
        end: toWibCalendarDate(b.endsAt),
        backgroundColor: palette.bg,
        borderColor: palette.border,
        textColor: palette.text
      };
    });
  }, [calendarPayload]);

  const kpiCards = isBlu
    ? [
        {
          label: 'Tunggu Bayar Sewa',
          value: byStatus.AWAITING_PAYMENT ?? 0,
          caption: 'Perlu verifikasi bukti bayar',
          href: '/admin/pembayaran',
          icon: CreditCard,
          accentBar: 'bg-[#1D4ED8]',
          iconTone: 'bg-[#EDF5FD] text-[#1D4ED8] border-[#C7DDF4]'
        },
        {
          label: 'Total Penyewaan',
          value: byType.RENTAL ?? 0,
          caption: 'Permohonan sewa eksternal',
          href: '/admin/penyewaan',
          icon: ReceiptText,
          accentBar: 'bg-[#B45309]',
          iconTone: 'bg-[#FBF4E2] text-[#854D0E] border-[#E9D7A7]'
        },
        {
          label: 'Antrean Sewa',
          value: summary.needsActionCount ?? 0,
          caption: `${byStatus.SUBMITTED ?? 0} baru · ${byStatus.UNDER_REVIEW ?? 0} tinjau`,
          href: '/admin/penyewaan',
          icon: ClipboardList,
          accentBar: 'bg-[#245C4D]',
          iconTone: 'bg-[#E8F2EE] text-[#245C4D] border-[#C8D9D3]'
        },
        {
          label: 'Transaksi Aktif',
          value: summary.activeTransactionsCount ?? 0,
          caption: `${byStatus.CONFIRMED ?? 0} terjadwal`,
          href: '/admin/transaksi-aktif',
          icon: Activity,
          accentBar: 'bg-[#245C4D]',
          iconTone: 'bg-[#E8F2EE] text-[#173B32] border-[#C8D9D3]'
        },
        {
          label: 'Sedang Digunakan',
          value: summary.inUseCount ?? 0,
          caption: 'Ruang sedang dipakai',
          href: '/admin/jadwal',
          icon: Clock,
          accentBar: 'bg-[#17191B]',
          iconTone: 'bg-[#F4F5F2] text-[#17191B] border-[#D9DFD9]'
        },
        {
          label: 'Arsip Selesai',
          value: byStatus.COMPLETED ?? 0,
          caption: 'Transaksi tuntas',
          href: '/admin/riwayat',
          icon: CheckCircle2,
          accentBar: 'bg-[#245C4D]',
          iconTone: 'bg-[#E8F2EE] text-[#245C4D] border-[#C8D9D3]'
        }
      ]
    : isOfficer
      ? [
          {
            label: 'Serah Kunci Hari Ini',
            value: summary.handoverTodayCount ?? 0,
            caption: 'Belum ambil kunci (Check-in)',
            href: '/admin/handover',
            icon: KeyRound,
            accentBar: 'bg-[#17191B]',
            iconTone: 'bg-[#F4F5F2] text-[#17191B] border-[#D9DFD9]'
          },
          {
            label: 'Sedang Digunakan',
            value: summary.inUseCount ?? 0,
            caption: 'Kunci dibawa pemohon',
            href: '/admin/handover',
            icon: Clock,
            accentBar: 'bg-[#B45309]',
            iconTone: 'bg-[#FBF4E2] text-[#854D0E] border-[#E9D7A7]'
          },
          {
            label: 'Melewati Jadwal',
            value: summary.overdueReturnCount ?? 0,
            caption: 'Kunci belum dikembalikan',
            href: '/admin/handover',
            icon: AlertTriangle,
            accentBar: (summary.overdueReturnCount ?? 0) > 0 ? 'bg-[#B42318]' : 'bg-[#9CA3AF]',
            iconTone:
              (summary.overdueReturnCount ?? 0) > 0
                ? 'bg-[#FDECEB] text-[#B42318] border-[#F2C9C4]'
                : 'bg-[#F4F5F2] text-[#626A6C] border-[#D9DFD9]'
          },
          {
            label: 'Transaksi Aktif',
            value: summary.activeTransactionsCount ?? 0,
            caption: `${byStatus.CONFIRMED ?? 0} siap digunakan`,
            href: '/admin/transaksi-aktif',
            icon: Activity,
            accentBar: 'bg-[#245C4D]',
            iconTone: 'bg-[#E8F2EE] text-[#245C4D] border-[#C8D9D3]'
          },
          {
            label: 'Total Terjadwal',
            value: byStatus.CONFIRMED ?? 0,
            caption: 'Agenda terkonfirmasi',
            href: '/admin/jadwal',
            icon: CalendarDays,
            accentBar: 'bg-[#1D4ED8]',
            iconTone: 'bg-[#EDF5FD] text-[#1D4ED8] border-[#C7DDF4]'
          },
          {
            label: 'Riwayat Selesai',
            value: byStatus.COMPLETED ?? 0,
            caption: 'Kunci kembali & tuntas',
            href: '/admin/riwayat',
            icon: CheckCircle2,
            accentBar: 'bg-[#245C4D]',
            iconTone: 'bg-[#E8F2EE] text-[#173B32] border-[#C8D9D3]'
          }
        ]
      : [
          {
            label: 'Perlu Diperiksa',
            value: summary.needsActionCount ?? 0,
            caption: `${byStatus.SUBMITTED ?? 0} baru · ${byStatus.UNDER_REVIEW ?? 0} tinjau`,
            href: '/admin/peminjaman',
            icon: ClipboardList,
            accentBar: 'bg-[#1D4ED8]',
            iconTone: 'bg-[#EDF5FD] text-[#1D4ED8] border-[#C7DDF4]'
          },
          {
            label: 'Transaksi Aktif',
            value: summary.activeTransactionsCount ?? 0,
            caption: `${byStatus.CONFIRMED ?? 0} terjadwal`,
            href: '/admin/transaksi-aktif',
            icon: Activity,
            accentBar: 'bg-[#245C4D]',
            iconTone: 'bg-[#E8F2EE] text-[#245C4D] border-[#C8D9D3]'
          },
          {
            label: 'Serah Kunci Hari Ini',
            value: summary.handoverTodayCount ?? 0,
            caption: 'Belum ambil kunci',
            href: '/admin/handover',
            icon: KeyRound,
            accentBar: 'bg-[#17191B]',
            iconTone: 'bg-[#F4F5F2] text-[#17191B] border-[#D9DFD9]'
          },
          {
            label: 'Sedang Digunakan',
            value: summary.inUseCount ?? 0,
            caption: 'Kunci dibawa pemohon',
            href: '/admin/handover',
            icon: Clock,
            accentBar: 'bg-[#B45309]',
            iconTone: 'bg-[#FBF4E2] text-[#854D0E] border-[#E9D7A7]'
          },
          {
            label: 'Melewati Jadwal',
            value: summary.overdueReturnCount ?? 0,
            caption: 'Belum dikembalikan',
            href: '/admin/transaksi-aktif',
            icon: AlertTriangle,
            accentBar: (summary.overdueReturnCount ?? 0) > 0 ? 'bg-[#B42318]' : 'bg-[#9CA3AF]',
            iconTone:
              (summary.overdueReturnCount ?? 0) > 0
                ? 'bg-[#FDECEB] text-[#B42318] border-[#F2C9C4]'
                : 'bg-[#F4F5F2] text-[#626A6C] border-[#D9DFD9]'
          },
          {
            label: 'Tunggu Bayar Sewa',
            value: byStatus.AWAITING_PAYMENT ?? 0,
            caption: `${byStatus.REVISION_REQUESTED ?? 0} tunggu revisi`,
            href: '/admin/penyewaan',
            icon: CreditCard,
            accentBar: 'bg-[#245C4D]',
            iconTone: 'bg-[#E8F2EE] text-[#173B32] border-[#C8D9D3]'
          }
        ];

  function handleCalendarViewChange(nextView) {
    setCalendarView(nextView);
    calendarRef.current?.getApi()?.changeView(nextView);
  }

  if (isApprover) {
    return <ApprovalQueue />;
  }

  return (
    <div className="space-y-4">
      {/* 1. Compact Role Metric Strip */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:px-5 sm:py-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold tracking-tight text-[#17191B]">
              {isBlu
                ? 'Ringkasan Layanan & Tarif BLU'
                : isOfficer
                  ? 'Ringkasan Operasional Penjaga Gedung'
                  : 'Ringkasan Operasional Rumah Tangga'}
            </h1>
            <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
              {summary.total ?? 0} Pengajuan
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isBlu ? (
              <>
                <Link
                  href="/admin/penyewaan"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E9D7A7] bg-[#FBF4E2] px-2.5 text-xs font-bold text-[#854D0E] transition-colors hover:bg-[#F5E8C7]"
                >
                  <ReceiptText size={13} className="shrink-0" />
                  <span>Penyewaan ({byType.RENTAL ?? 0})</span>
                </Link>
                <Link
                  href="/admin/gedung"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                >
                  <Building2 size={13} className="shrink-0 text-[#245C4D]" />
                  <span>Tarif BLU</span>
                </Link>
                <Link
                  href="/admin/jadwal"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                >
                  <CalendarDays size={13} className="shrink-0 text-[#245C4D]" />
                  <span>Kalender</span>
                </Link>
              </>
            ) : isOfficer ? (
              <>
                <Link
                  href="/admin/transaksi-aktif"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#C8D9D3] bg-[#E8F2EE] px-2.5 text-xs font-bold text-[#173B32] transition-colors hover:bg-[#D6E8E0]"
                >
                  <Activity size={13} className="shrink-0" />
                  <span>Transaksi Aktif ({summary.activeTransactionsCount ?? 0})</span>
                </Link>
                <Link
                  href="/admin/jadwal"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                >
                  <CalendarDays size={13} className="shrink-0 text-[#245C4D]" />
                  <span>Kalender</span>
                </Link>
                <Link
                  href="/admin/riwayat"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                >
                  <History size={13} className="shrink-0 text-[#245C4D]" />
                  <span>Riwayat</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/admin/peminjaman"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#C8D9D3] bg-[#E8F2EE] px-2.5 text-xs font-bold text-[#173B32] transition-colors hover:bg-[#D6E8E0]"
                >
                  <FileSpreadsheet size={13} className="shrink-0" />
                  <span>Peminjaman ({byType.INTERNAL ?? 0})</span>
                </Link>
                <Link
                  href="/admin/penyewaan"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E9D7A7] bg-[#FBF4E2] px-2.5 text-xs font-bold text-[#854D0E] transition-colors hover:bg-[#F5E8C7]"
                >
                  <ReceiptText size={13} className="shrink-0" />
                  <span>Penyewaan ({byType.RENTAL ?? 0})</span>
                </Link>
                <Link
                  href="/admin/jadwal"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
                >
                  <CalendarDays size={13} className="shrink-0 text-[#245C4D]" />
                  <span>Kalender</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Compact Single-Row Metric Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] px-3 py-2 transition-all hover:border-[#245C4D] hover:bg-white hover:shadow-xs"
              >
                <span className={`absolute inset-x-0 top-0 h-0.5 ${card.accentBar}`} aria-hidden="true" />
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[#505759]">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${card.iconTone}`}
                  >
                    <Icon size={11} aria-hidden="true" />
                  </span>
                </div>

                <div className="my-1 flex items-baseline justify-between">
                  <span className="text-xl font-extrabold leading-none tracking-tight text-[#17191B] tabular-nums">
                    {summaryLoading ? '—' : card.value}
                  </span>
                  <ArrowUpRight
                    size={11}
                    className="text-[#626A6C] opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </div>

                <p className="truncate text-[10px] text-[#626A6C]" title={card.caption}>
                  {card.caption}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 2. Role-Prioritized Primary Operational Work Queue */}
      {isBlu && (
        <div className="space-y-4">
          <PaymentPanel />
        </div>
      )}

      {isOfficer && (
        <div className="space-y-4">
          <UsagePanel mode="handover" defaultFilter="ALL" />
        </div>
      )}

      {/* Primary Bookings Manager Table (Admin primary queue, or BLU rental queue) */}
      {!isOfficer && (
        <AdminBookingsManager
          key={isBlu ? 'blu-manager' : 'admin-manager'}
          title={
            isBlu
              ? 'Daftar Penyewaan Umum BLU'
              : 'Daftar Pengajuan Perlu Diperiksa'
          }
          defaultStatusGroup={isBlu ? 'QUEUE' : 'QUEUE'}
          defaultBookingType={isBlu ? 'RENTAL' : ''}
          showPaymentColumn={true}
          showHandoverColumn={!isBlu}
          quickFilterTabs={isBlu ? BLU_QUICK_TABS : QUICK_TABS}
          onMutateSuccess={() => mutateSummary()}
        />
      )}

      {/* 3. Operational Calendar (7 cols) + Urgent & Activity Feed (5 cols) */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Left 7 Columns: Compact FullCalendar Widget */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#D9DFD9] bg-white p-3.5 shadow-xs sm:p-4 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
                  <CalendarDays size={13} />
                </span>
                <h2 className="text-xs font-bold text-[#17191B] sm:text-sm">Kalender Jadwal</h2>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.prev()}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.today()}
                  className="h-6 rounded-md border border-[#D9DFD9] bg-white px-2 text-[10px] font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.next()}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight size={13} />
                </button>
                <span className="ml-1 text-[11px] font-bold capitalize text-[#17191B]">
                  {calendarTitle || 'Kalender'}
                </span>

                <div className="ml-1 inline-flex rounded-md border border-[#D9DFD9] bg-[#F4F5F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleCalendarViewChange('dayGridMonth')}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      calendarView === 'dayGridMonth'
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    Bulan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCalendarViewChange('timeGridWeek')}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      calendarView === 'timeGridWeek'
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    Minggu
                  </button>
                </div>
              </div>
            </div>

            <div className="vc-calendar mt-2 text-xs">
              <FullCalendar
                ref={calendarRef}
                plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin]}
                initialView={calendarView}
                locale={idLocale}
                timeZone="UTC"
                headerToolbar={false}
                height="auto"
                contentHeight={270}
                expandRows={false}
                dayMaxEvents={2}
                allDaySlot={false}
                slotMinTime="07:00:00"
                slotMaxTime="21:00:00"
                slotDuration="01:00:00"
                events={calendarEvents}
                datesSet={(info) => {
                  setCalendarTitle(info.view.title);
                  const nextStart = info.start ? info.start.toISOString() : '';
                  const nextEnd = info.end ? info.end.toISOString() : '';
                  setCalRange((prev) =>
                    prev.startDate === nextStart && prev.endDate === nextEnd
                      ? prev
                      : { startDate: nextStart, endDate: nextEnd }
                  );
                }}
                eventClick={(info) => {
                  info.jsEvent.preventDefault();
                  if (info.event.id) {
                    router.push(`/admin/pengajuan/${info.event.id}`);
                  }
                }}
              />
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E5E1] pt-2 text-[10px] text-[#505759]">
            <div className="flex flex-wrap items-center gap-2.5 font-semibold">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs border border-[#245C4D] bg-[#E8F2EE]" />
                <span>Peminjaman</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs border border-[#D97706] bg-[#FEF3C7]" />
                <span>Penyewaan</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-xs border border-[#2563EB] bg-[#DBEAFE]" />
                <span>Tunggu Bayar</span>
              </span>
            </div>
            <Link
              href="/admin/jadwal"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#245C4D] hover:underline"
            >
              <span>Kalender Penuh</span>
              <ArrowUpRight size={11} />
            </Link>
          </div>
        </div>

        {/* Right 5 Columns: Urgent Items & Tabbed Activity / Upcoming Feed */}
        <div className="flex flex-col gap-3.5 lg:col-span-5">
          {/* Card A: Butuh Perhatian */}
          <div className="rounded-2xl border border-[#D9DFD9] bg-white p-3.5 shadow-xs sm:p-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2">
              <div className="flex items-center gap-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#FDECEB] text-[#B42318]">
                  <AlertTriangle size={13} />
                </span>
                <h2 className="text-xs font-bold text-[#17191B] sm:text-sm">Butuh Perhatian</h2>
              </div>
              <Link
                href={isBlu ? '/admin/pembayaran' : isOfficer ? '/admin/handover' : '/admin/peminjaman'}
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#245C4D] hover:underline"
              >
                <span>{isBlu ? 'Pembayaran' : isOfficer ? 'Serah Kunci' : 'Peminjaman'}</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>

            <div className="mt-2 divide-y divide-[#E1E5E1]">
              {summaryLoading ? (
                <div className="space-y-1.5 py-1">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded-lg bg-[#F4F5F2]" />
                  ))}
                </div>
              ) : (summary.attentionBookings || []).length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#626A6C]">
                  <CheckCircle2 size={14} className="text-[#245C4D]" />
                  <span>Tidak ada transaksi yang melewati jadwal.</span>
                </div>
              ) : (
                summary.attentionBookings.slice(0, 3).map((item) => {
                  const isOverdue =
                    item.status === 'CONFIRMED' && new Date(item.endsAt) < new Date();
                  return (
                    <div key={item.id} className="py-1.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold tracking-tight text-[#17191B] whitespace-nowrap">
                              {item.publicReference}
                            </span>
                            {isOverdue ? (
                              <span className="rounded bg-[#FDECEB] px-1 py-0.2 text-[9px] font-bold text-[#B42318]">
                                Terlambat
                              </span>
                            ) : (
                              <StatusBadge status={item.status} />
                            )}
                          </div>
                          <p className="truncate text-xs font-semibold text-[#17191B]">
                            {item.eventName}
                          </p>
                          <p className="truncate text-[10px] text-[#626A6C]">
                            {item.building?.name} · {item.requester?.name || 'Pemohon'}
                          </p>
                        </div>
                        <Link
                          href={`/admin/pengajuan/${item.id}`}
                          className="inline-flex h-6 shrink-0 items-center rounded-md border border-[#D9DFD9] bg-[#F8F9F7] px-2 text-[10px] font-semibold text-[#17191B] hover:bg-[#17191B] hover:text-white"
                        >
                          Proses
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Card B: Tabbed Aktivitas & Agenda Terdekat */}
          <div className="flex flex-1 flex-col justify-between rounded-2xl border border-[#D9DFD9] bg-white p-3.5 shadow-xs sm:p-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2">
                <div className="inline-flex rounded-lg border border-[#E1E5E1] bg-[#F4F5F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => setRadarTab('ACTIVITY')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      radarTab === 'ACTIVITY'
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    <History size={11} />
                    <span>Aktivitas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadarTab('UPCOMING')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      radarTab === 'UPCOMING'
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    <Building2 size={11} />
                    <span>Agenda ({(summary.upcomingBookings || []).length})</span>
                  </button>
                </div>

                <Link
                  href={radarTab === 'ACTIVITY' ? '/admin/riwayat' : '/admin/transaksi-aktif'}
                  className="text-[11px] font-bold text-[#245C4D] hover:underline"
                >
                  {radarTab === 'ACTIVITY' ? 'Riwayat' : 'Semua'}
                </Link>
              </div>

              <div className="mt-2 divide-y divide-[#E1E5E1]">
                {summaryLoading ? (
                  <div className="space-y-1.5 py-1">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-10 animate-pulse rounded-lg bg-[#F4F5F2]" />
                    ))}
                  </div>
                ) : radarTab === 'ACTIVITY' ? (
                  (summary.recentActivity || []).length === 0 ? (
                    <div className="py-5 text-center text-xs text-[#626A6C]">
                      Belum ada aktivitas terbaru.
                    </div>
                  ) : (
                    summary.recentActivity.slice(0, 3).map((act) => (
                      <div key={act.id} className="py-1.5 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#17191B]">
                              <span className="font-mono text-[10px] font-bold tracking-tight whitespace-nowrap">
                                {act.booking?.publicReference || '-'}
                              </span>{' '}
                              →{' '}
                              <span className="text-[#245C4D]">
                                {STATUS_LABELS[act.toStatus] || act.toStatus}
                              </span>
                            </p>
                            <p className="truncate text-[10px] text-[#505759]">
                              {act.note || act.booking?.eventName || '-'}
                            </p>
                          </div>
                          {act.booking?.id && (
                            <Link
                              href={`/admin/pengajuan/${act.booking.id}`}
                              className="shrink-0 text-[10px] font-semibold text-[#245C4D] hover:underline"
                            >
                              Buka
                            </Link>
                          )}
                        </div>
                      </div>
                    ))
                  )
                ) : (summary.upcomingBookings || []).length === 0 ? (
                  <div className="py-5 text-center text-xs text-[#626A6C]">
                    Belum ada agenda terdekat.
                  </div>
                ) : (
                  summary.upcomingBookings.slice(0, 3).map((item) => (
                    <div key={item.id} className="py-1.5 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[10px] font-bold text-[#245C4D]">
                              {item.building?.name}
                            </span>
                            <span className="rounded bg-[#F4F5F2] px-1 py-0.2 text-[9px] font-semibold text-[#505759]">
                              {item.bookingType === 'RENTAL' ? 'Sewa' : 'Pinjam'}
                            </span>
                          </div>
                          <p className="truncate text-xs font-semibold text-[#17191B]">
                            {item.eventName}
                          </p>
                        </div>
                        <Link
                          href={`/admin/pengajuan/${item.id}`}
                          className="inline-flex h-6 shrink-0 items-center rounded-md border border-[#D9DFD9] px-2 text-[10px] font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                        >
                          Detail
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-2 border-t border-[#E1E5E1] pt-2">
              <Link
                href="/admin/riwayat"
                className="flex items-center justify-between text-[11px] font-semibold text-[#17191B] hover:text-[#245C4D]"
              >
                <span>Buka Riwayat Transaksi</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Compact Website Traffic Analytics (Bottom - Admin Only) */}
      {isAdmin && <TrafficPanel />}
    </div>
  );
}

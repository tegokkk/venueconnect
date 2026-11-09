'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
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
import { getAdminBookingSummary, getAdminBookings } from '@/lib/api-client';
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
    label: 'Antrean Perlu Tindakan',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: ''
  },
  {
    id: 'INTERNAL_QUEUE',
    label: 'Peminjaman Masuk',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: 'INTERNAL'
  },
  {
    id: 'RENTAL_QUEUE',
    label: 'Penyewaan Masuk',
    status: '',
    statusGroup: 'QUEUE',
    bookingType: 'RENTAL'
  },
  {
    id: 'ACTIVE',
    label: 'Sedang Aktif / Terjadwal',
    status: '',
    statusGroup: 'ACTIVE',
    bookingType: ''
  },
  {
    id: 'ALL',
    label: 'Semua Pengajuan',
    status: '',
    statusGroup: 'ALL',
    bookingType: ''
  }
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const calendarRef = useRef(null);
  const [calendarView, setCalendarView] = useState('dayGridMonth');
  const [calendarTitle, setCalendarTitle] = useState('');
  const [calRange, setCalRange] = useState({ startDate: '', endDate: '' });
  const [radarTab, setRadarTab] = useState('ACTIVITY');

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

  const kpiCards = [
    {
      label: 'Perlu Diperiksa',
      value: summary.needsActionCount ?? 0,
      caption: `${byStatus.SUBMITTED ?? 0} baru · ${byStatus.UNDER_REVIEW ?? 0} tinjau · ${byStatus.AWAITING_APPROVAL ?? 0} approver`,
      href: '/persetujuan',
      icon: ClipboardList,
      accentBar: 'bg-[#1D4ED8]',
      iconTone: 'bg-[#EDF5FD] text-[#1D4ED8] border-[#C7DDF4]'
    },
    {
      label: 'Transaksi Aktif',
      value: summary.activeTransactionsCount ?? 0,
      caption: `${byStatus.CONFIRMED ?? 0} terjadwal · ${byStatus.AWAITING_PAYMENT ?? 0} tunggu bayar`,
      href: '/admin/transaksi-aktif',
      icon: Activity,
      accentBar: 'bg-[#245C4D]',
      iconTone: 'bg-[#E8F2EE] text-[#245C4D] border-[#C8D9D3]'
    },
    {
      label: 'Serah Kunci Hari Ini',
      value: summary.handoverTodayCount ?? 0,
      caption: 'Jadwal hari ini belum ambil kunci',
      href: '/admin/handover',
      icon: KeyRound,
      accentBar: 'bg-[#17191B]',
      iconTone: 'bg-[#F4F5F2] text-[#17191B] border-[#D9DFD9]'
    },
    {
      label: 'Sedang Digunakan',
      value: summary.inUseCount ?? 0,
      caption: 'Kunci dibawa pemohon / aktif',
      href: '/admin/handover',
      icon: Clock,
      accentBar: 'bg-[#B45309]',
      iconTone: 'bg-[#FBF4E2] text-[#854D0E] border-[#E9D7A7]'
    },
    {
      label: 'Melewati Jadwal',
      value: summary.overdueReturnCount ?? 0,
      caption: 'Waktu habis & belum selesai',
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
      caption: `${byStatus.REVISION_REQUESTED ?? 0} pengajuan tunggu revisi`,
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

  return (
    <div className="space-y-5">
      {/* 1. Compact Command Bar & Proportional 6-KPI Grid */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#E8ECE8] pb-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-[#17191B] sm:text-lg">
                Ringkasan Operasional Peminjaman &amp; Penyewaan
              </h1>
              <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
                {summary.total ?? 0} Total Pengajuan
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Pantau pengajuan masuk, verifikasi pembayaran sewa, serta kelola serah-terima kunci gedung dalam satu tampilan.
            </p>
          </div>

          {/* Aligned 36px (h-9) Quick Navigation Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/peminjaman"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C8D9D3] bg-[#E8F2EE] px-3 text-xs font-bold text-[#173B32] transition-colors hover:bg-[#D6E8E0]"
            >
              <FileSpreadsheet size={14} className="shrink-0" />
              <span>Peminjaman ({byType.INTERNAL ?? 0})</span>
              <ArrowUpRight size={12} className="shrink-0 opacity-75" />
            </Link>

            <Link
              href="/admin/penyewaan"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E9D7A7] bg-[#FBF4E2] px-3 text-xs font-bold text-[#854D0E] transition-colors hover:bg-[#F5E8C7]"
            >
              <ReceiptText size={14} className="shrink-0" />
              <span>Penyewaan ({byType.RENTAL ?? 0})</span>
              <ArrowUpRight size={12} className="shrink-0 opacity-75" />
            </Link>

            <Link
              href="/admin/jadwal"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
            >
              <CalendarDays size={14} className="shrink-0 text-[#245C4D]" />
              <span>Kalender &amp; Blokir</span>
            </Link>

            <Link
              href="/admin/handover"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
            >
              <KeyRound size={13} className="shrink-0" />
              <span>Serah-Terima Kunci</span>
            </Link>
          </div>
        </div>

        {/* 6 Aligned & Proportional KPI Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] p-3.5 transition-all hover:border-[#245C4D] hover:bg-white hover:shadow-xs"
              >
                <span className={`absolute inset-x-0 top-0 h-0.5 ${card.accentBar}`} aria-hidden="true" />
                <div className="flex h-7 items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-bold uppercase tracking-wider text-[#505759]">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${card.iconTone}`}
                  >
                    <Icon size={14} aria-hidden="true" />
                  </span>
                </div>

                <div className="my-2 flex items-baseline justify-between">
                  <span className="text-2xl font-extrabold leading-none tracking-tight text-[#17191B]">
                    {summaryLoading ? '—' : card.value}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#245C4D] opacity-80 group-hover:opacity-100">
                    <span>Buka</span>
                    <ArrowUpRight size={11} />
                  </span>
                </div>

                <p className="truncate text-[11px] text-[#626A6C]" title={card.caption}>
                  {card.caption}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 2. Primary Action Queue & Bookings Table (Prioritized Above the Fold) */}
      <AdminBookingsManager
        title="Meja Kerja Pengajuan Peminjaman & Penyewaan"
        subtitle="Prioritas menampilkan antrean pengajuan yang membutuhkan pemeriksaan berkas, keputusan persetujuan, atau verifikasi."
        defaultStatusGroup="QUEUE"
        showPaymentColumn={true}
        showHandoverColumn={true}
        quickFilterTabs={QUICK_TABS}
        onMutateSuccess={() => mutateSummary()}
      />

      <TrafficPanel />

      {/* 3. Balanced Bottom Workspace: Compact FullCalendar (7 cols) + Operational Radar (5 cols) */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* Left 7 Columns: Compact FullCalendar Widget */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
                  <CalendarDays size={15} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#17191B]">Kalender Jadwal Operasional</h2>
                  <p className="text-[11px] text-[#626A6C]">Klik agenda pada tanggal untuk membuka detail pengajuan</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.prev()}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.today()}
                  className="h-7 rounded-lg border border-[#D9DFD9] bg-white px-2 text-[11px] font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.next()}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight size={14} />
                </button>
                <span className="ml-1 text-xs font-bold capitalize text-[#17191B]">
                  {calendarTitle || 'Kalender'}
                </span>

                <div className="ml-1 inline-flex rounded-lg border border-[#D9DFD9] bg-[#F4F5F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleCalendarViewChange('dayGridMonth')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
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
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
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

            <div className="vc-calendar mt-3 text-xs">
              <FullCalendar
                ref={calendarRef}
                plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin]}
                initialView={calendarView}
                locale={idLocale}
                timeZone="UTC"
                headerToolbar={false}
                height="auto"
                contentHeight={320}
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

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E5E1] pt-3 text-[11px] text-[#505759]">
            <div className="flex flex-wrap items-center gap-3 font-semibold">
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
              className="inline-flex items-center gap-1 text-xs font-bold text-[#245C4D] hover:underline"
            >
              <span>Kelola Kalender Penuh &amp; Blokir Jadwal</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>

        {/* Right 5 Columns: Attention Items & Tabbed Activity / Upcoming Feed */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Card A: Transaksi Butuh Perhatian Segera */}
          <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FDECEB] text-[#B42318]">
                  <AlertTriangle size={14} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#17191B]">Butuh Perhatian Segera</h2>
                  <p className="text-[11px] text-[#626A6C]">Terlambat selesai atau menunggu tindakan</p>
                </div>
              </div>
              <Link
                href="/persetujuan"
                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#245C4D] hover:underline"
              >
                <span>Antrean</span>
                <ArrowUpRight size={12} />
              </Link>
            </div>

            <div className="mt-2.5 divide-y divide-[#E1E5E1]">
              {summaryLoading ? (
                <div className="space-y-2 py-1">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-lg bg-[#F4F5F2]" />
                  ))}
                </div>
              ) : (summary.attentionBookings || []).length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#626A6C]">
                  <CheckCircle2 size={16} className="text-[#245C4D]" />
                  <span>Tidak ada transaksi yang melewati jadwal saat ini.</span>
                </div>
              ) : (
                summary.attentionBookings.slice(0, 3).map((item) => {
                  const isOverdue =
                    item.status === 'CONFIRMED' && new Date(item.endsAt) < new Date();
                  return (
                    <div key={item.id} className="py-2 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-[#17191B]">
                              {item.publicReference}
                            </span>
                            {isOverdue ? (
                              <span className="rounded bg-[#FDECEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B42318]">
                                Melewati Jadwal
                              </span>
                            ) : (
                              <StatusBadge status={item.status} />
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#17191B]">
                            {item.eventName}
                          </p>
                          <p className="truncate text-[11px] text-[#626A6C]">
                            {item.building?.name} · {item.requester?.name || 'Pemohon'}
                          </p>
                        </div>
                        <Link
                          href={`/admin/pengajuan/${item.id}`}
                          className="inline-flex h-7 shrink-0 items-center rounded-lg border border-[#D9DFD9] bg-[#F8F9F7] px-2.5 text-[11px] font-semibold text-[#17191B] hover:bg-[#17191B] hover:text-white"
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

          {/* Card B: Tabbed Aktivitas Terbaru & Jadwal Pemakaian Terdekat */}
          <div className="flex flex-1 flex-col justify-between rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2.5">
                <div className="inline-flex rounded-lg border border-[#E1E5E1] bg-[#F4F5F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => setRadarTab('ACTIVITY')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      radarTab === 'ACTIVITY'
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    <History size={12} />
                    <span>Aktivitas Terbaru</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadarTab('UPCOMING')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      radarTab === 'UPCOMING'
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    <Building2 size={12} />
                    <span>Agenda Terdekat ({(summary.upcomingBookings || []).length})</span>
                  </button>
                </div>

                <Link
                  href={radarTab === 'ACTIVITY' ? '/admin/riwayat' : '/admin/transaksi-aktif'}
                  className="text-xs font-bold text-[#245C4D] hover:underline"
                >
                  {radarTab === 'ACTIVITY' ? 'Arsip' : 'Semua'}
                </Link>
              </div>

              <div className="mt-2.5 divide-y divide-[#E1E5E1]">
                {summaryLoading ? (
                  <div className="space-y-2 py-1">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 animate-pulse rounded-lg bg-[#F4F5F2]" />
                    ))}
                  </div>
                ) : radarTab === 'ACTIVITY' ? (
                  (summary.recentActivity || []).length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#626A6C]">
                      Belum ada catatan aktivitas terbaru.
                    </div>
                  ) : (
                    summary.recentActivity.slice(0, 4).map((act) => (
                      <div key={act.id} className="py-2 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#17191B]">
                              <span className="font-mono text-[11px] font-bold">
                                {act.booking?.publicReference || '-'}
                              </span>{' '}
                              →{' '}
                              <span className="text-[#245C4D]">
                                {STATUS_LABELS[act.toStatus] || act.toStatus}
                              </span>
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#505759]">
                              {act.note || act.booking?.eventName || '-'}
                            </p>
                            <p className="text-[10px] text-[#626A6C]">
                              {act.actor?.name ? `${act.actor.name} · ` : ''}
                              {formatWibDateTime(act.createdAt)}
                            </p>
                          </div>
                          {act.booking?.id && (
                            <Link
                              href={`/admin/pengajuan/${act.booking.id}`}
                              className="shrink-0 text-[11px] font-semibold text-[#245C4D] hover:underline"
                            >
                              Buka
                            </Link>
                          )}
                        </div>
                      </div>
                    ))
                  )
                ) : (summary.upcomingBookings || []).length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#626A6C]">
                    Belum ada jadwal pemakaian gedung terdekat.
                  </div>
                ) : (
                  summary.upcomingBookings.slice(0, 4).map((item) => (
                    <div key={item.id} className="py-2 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[11px] font-bold text-[#245C4D]">
                              {item.building?.name}
                            </span>
                            <span className="rounded bg-[#F4F5F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#505759]">
                              {item.bookingType === 'RENTAL' ? 'Sewa' : 'Pinjam'}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#17191B]">
                            {item.eventName}
                          </p>
                          <p className="text-[11px] text-[#626A6C]">
                            {formatWibDateTime(item.startsAt)} WIB
                          </p>
                        </div>
                        <Link
                          href={`/admin/pengajuan/${item.id}`}
                          className="inline-flex h-7 shrink-0 items-center rounded-lg border border-[#D9DFD9] px-2 text-[11px] font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                        >
                          Detail
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-3 border-t border-[#E1E5E1] pt-2.5">
              <Link
                href="/admin/riwayat"
                className="flex items-center justify-between text-xs font-semibold text-[#17191B] hover:text-[#245C4D]"
              >
                <span>Buka Riwayat &amp; Laporan Transaksi Lengkap</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

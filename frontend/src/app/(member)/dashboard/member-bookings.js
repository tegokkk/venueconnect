'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import idLocale from '@fullcalendar/react/locales/id';
import {
  Building2,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  Calendar,
  CalendarDays,
  LogIn,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  PlusCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  User,
  ShieldCheck
} from 'lucide-react';

import { getCurrentUser, getMyBookingSummary, getMyBookings } from '@/lib/api-client';
import { formatBookingDate, getBookingNextStepCopy } from '@/lib/booking-display';
import { getApiErrorState } from '@/lib/api-error-state';
import { isDashboardAccessError, useDashboardSession } from '@/hooks/use-dashboard-session';
import StatusBadge from '@/components/status-badge';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const EMPTY_LIST = [];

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
  if (booking.status === 'AWAITING_PAYMENT' || booking.status === 'REVISION_REQUESTED' || booking.status === 'DRAFT') {
    return { bg: '#DBEAFE', border: '#2563EB', text: '#1E40AF' };
  }
  return { bg: '#F3F4F6', border: '#6B7280', text: '#1F2937' };
}

const QUICK_TABS = [
  { id: 'ALL', label: 'Semua', status: '' },
  {
    id: 'ACTION',
    label: 'Perlu Tindakan',
    status: 'DRAFT,REVISION_REQUESTED,AWAITING_PAYMENT'
  },
  {
    id: 'PENDING',
    label: 'Sedang Diproses',
    status: 'DRAFT,SUBMITTED,UNDER_REVIEW,REVISION_REQUESTED,AWAITING_APPROVAL,AWAITING_PAYMENT'
  },
  { id: 'CONFIRMED', label: 'Disetujui', status: 'CONFIRMED' },
  { id: 'COMPLETED', label: 'Selesai', status: 'COMPLETED' },
  { id: 'CLOSED', label: 'Ditolak / Batal', status: 'REJECTED,CANCELLED,EXPIRED' }
];

const ACTOR_GUIDES = {
  MAHASISWA: {
    heading: 'Ringkasan Peminjaman Mahasiswa',
    badge: 'Internal · Bebas Tarif Sewa',
    ctaLabel: 'Ajukan Peminjaman',
    ctaHref: '/dashboard/ajukan?purpose=loan',
    rulesTitle: 'Ketentuan Peminjaman Mahasiswa',
    rules: [
      'Khusus gedung kampus yang mendukung peminjaman internal Polinela.',
      'Wajib mengunggah 1 berkas PDF Surat Permohonan / Proposal (maks. 5 MB) sebelum mengirim draf.',
      'Setelah disetujui Pengelola Rumah Tangga, tunjukkan referensi saat serah-terima kunci dengan Penjaga Gedung.'
    ]
  },
  DOSEN_PEGAWAI: {
    heading: 'Ringkasan Peminjaman Dosen & Teknisi',
    badge: 'Internal · Kegiatan Akademik & Unit',
    ctaLabel: 'Ajukan Peminjaman',
    ctaHref: '/dashboard/ajukan?purpose=loan',
    rulesTitle: 'Ketentuan Peminjaman Dosen & Teknisi',
    rules: [
      'Pengajuan peminjaman kegiatan akademik langsung masuk antrean pemeriksaan Pengelola Rumah Tangga.',
      'Tidak dikenakan tarif penyewaan eksternal (bebas biaya sewa internal).',
      'Koordinasikan pengambilan dan pengembalian kunci ruang dengan Penjaga Gedung sesuai jadwal WIB.'
    ]
  },
  UMUM: {
    heading: 'Ringkasan Penyewaan Masyarakat Umum',
    badge: 'Eksternal · Tarif Resmi BLU',
    ctaLabel: 'Ajukan Penyewaan',
    ctaHref: '/dashboard/ajukan?purpose=rental',
    rulesTitle: 'Ketentuan Penyewaan Masyarakat Umum',
    rules: [
      'Pilih gedung dengan layanan penyewaan umum dan tinjau estimasi tarif resmi BLU Polinela.',
      'Setelah disetujui, catat nomor referensi transfer dan unggah bukti bayar sebelum tenggat waktu.',
      'Verifikator BLU akan mengonfirmasi jadwal setelah bukti pembayaran terverifikasi.'
    ]
  }
};

async function fetchMemberBookings([, , page, status, search]) {
  const response = await getMyBookings({ page, pageSize: 20, status: status || undefined, search: search || undefined });
  if (!response.success || !Array.isArray(response.data)) {
    throw new Error('Respons pengajuan tidak valid.');
  }
  return response;
}

export default function MemberBookingsDashboard() {
  const router = useRouter();
  const calendarRef = useRef(null);
  const [calendarView, setCalendarView] = useState('dayGridMonth');
  const [calendarTitle, setCalendarTitle] = useState('');
  const params = useSearchParams();
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const statusFilter = params.get('status') || '';
  const searchQuery = params.get('q')?.slice(0, 120) || '';
  const from = new URLSearchParams();
  if (page > 1) from.set('page', String(page));
  if (statusFilter) from.set('status', statusFilter);
  if (searchQuery) from.set('q', searchQuery);
  const detailSuffix = from.size ? '?from=' + encodeURIComponent('/dashboard?' + from) : '';

  function updateList(next = {}) {
    const query = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(next)) {
      if (value) query.set(key, String(value));
      else query.delete(key);
    }
    window.history.replaceState(null, '', query.size ? '/dashboard?' + query : '/dashboard');
  }

  const session = useDashboardSession();
  const { scope } = session;

  const {
    data: mePayload,
    isLoading: meLoading,
    error: meError
  } = useSWR(
    scope ? ['me-profile-session', scope] : null,
    () => getCurrentUser(),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  const userProfile = mePayload?.data || null;
  const profileLoading = Boolean(session.isPending || meLoading || (scope && !mePayload && !meError));
  const category = userProfile?.applicantCategory || userProfile?.accountCategory || 'MAHASISWA';
  const actorConfig = ACTOR_GUIDES[category] || ACTOR_GUIDES.MAHASISWA;

  const search = searchQuery.trim();
  const list = useSWR(
    scope ? ['member-bookings', scope, page, statusFilter, search] : null,
    fetchMemberBookings,
    { shouldRetryOnError: false }
  );
  const widgetList = useSWR(
    scope && search ? ['member-bookings', scope, page, statusFilter, ''] : null,
    fetchMemberBookings,
    { shouldRetryOnError: false }
  );

  const totals = useSWR(
    scope ? ['member-booking-summary', scope] : null,
    getMyBookingSummary,
    { shouldRetryOnError: false }
  );

  const accessError = [session.error, list.error, totals.error].find(isDashboardAccessError);
  const error = accessError ?? session.error ?? list.error;
  const loading = !error && (session.isPending || list.isLoading);
  const refreshing = session.isPending || list.isValidating || totals.isValidating;
  const rawBookings = (search ? widgetList.data : list.data)?.data ?? EMPTY_LIST;
  const meta = accessError ? null : list.data?.meta;
  const summary = accessError ? null : totals.data?.data;

  const bookings = list.data?.data ?? EMPTY_LIST;

  const attentionBookings = useMemo(
    () =>
      rawBookings.filter((b) =>
        ['DRAFT', 'REVISION_REQUESTED', 'AWAITING_PAYMENT'].includes(b.status)
      ),
    [rawBookings]
  );

  const calendarEvents = useMemo(() => {
    return rawBookings
      .filter((b) => !['CANCELLED', 'REJECTED', 'EXPIRED'].includes(b.status))
      .map((b) => {
        const palette = getEventPalette(b);
        const buildingTag = b.building?.name ? `${b.building.name}: ` : '';
        return {
          id: b.id,
          title: `${buildingTag}${b.eventName}`,
          start: toWibCalendarDate(b.startsAt),
          end: toWibCalendarDate(b.endsAt),
          backgroundColor: palette.bg,
          borderColor: palette.border,
          textColor: palette.text
        };
      });
  }, [rawBookings]);

  const reload = () => {
    if (scope) {
      void list.mutate();
      void totals.mutate();
    } else {
      void session.refetch();
    }
  };

  function handleCalendarViewChange(nextView) {
    setCalendarView(nextView);
    calendarRef.current?.getApi()?.changeView(nextView);
  }

  const byStatus = summary?.byStatus || {};
  const needsActionCount =
    summary?.needsAction ??
    (byStatus.DRAFT ?? 0) + (byStatus.REVISION_REQUESTED ?? 0) + (byStatus.AWAITING_PAYMENT ?? 0);
  const closedCount = (summary?.rejected ?? 0) + (summary?.cancelled ?? 0);

  const kpiCards = [
    {
      label: 'Total Pengajuan',
      value: summary?.total ?? 0,
      caption: 'Semua permohonan akun',
      filterValue: '',
      icon: ClipboardList,
      accentBar: 'bg-[#17191B]',
      iconTone: 'bg-[#F4F5F2] text-[#17191B] border-[#D9DFD9]'
    },
    {
      label: 'Perlu Tindakan',
      value: needsActionCount,
      caption: profileLoading
        ? 'Memuat status akun…'
        : category === 'UMUM'
          ? 'Unggah bukti bayar / revisi'
          : 'Kirim draf / unggah berkas',
      filterValue: 'DRAFT,REVISION_REQUESTED,AWAITING_PAYMENT',
      icon: AlertTriangle,
      accentBar: needsActionCount > 0 ? 'bg-[#B45309]' : 'bg-[#9CA3AF]',
      iconTone:
        needsActionCount > 0
          ? 'bg-[#FBF4E2] text-[#854D0E] border-[#E9D7A7]'
          : 'bg-[#F4F5F2] text-[#626A6C] border-[#D9DFD9]'
    },
    {
      label: 'Sedang Diproses',
      value: summary?.pending ?? 0,
      caption: 'Menunggu pemeriksaan',
      filterValue:
        'DRAFT,SUBMITTED,UNDER_REVIEW,REVISION_REQUESTED,AWAITING_APPROVAL,AWAITING_PAYMENT',
      icon: Clock,
      accentBar: 'bg-[#1D4ED8]',
      iconTone: 'bg-[#EDF5FD] text-[#1D4ED8] border-[#C7DDF4]'
    },
    {
      label: 'Disetujui',
      value: summary?.confirmed ?? 0,
      caption: 'Jadwal terkonfirmasi',
      filterValue: 'CONFIRMED',
      icon: CheckCircle2,
      accentBar: 'bg-[#245C4D]',
      iconTone: 'bg-[#E8F2EE] text-[#245C4D] border-[#C8D9D3]'
    },
    {
      label: 'Selesai',
      value: summary?.completed ?? 0,
      caption: 'Kegiatan terlaksana',
      filterValue: 'COMPLETED',
      icon: Calendar,
      accentBar: 'bg-[#245C4D]',
      iconTone: 'bg-[#E8F2EE] text-[#173B32] border-[#C8D9D3]'
    },
    {
      label: 'Ditolak / Batal',
      value: closedCount,
      caption: `${summary?.rejected ?? 0} ditolak`,
      filterValue: 'REJECTED,CANCELLED,EXPIRED',
      icon: XCircle,
      accentBar: 'bg-[#9CA3AF]',
      iconTone: 'bg-[#F4F5F2] text-[#626A6C] border-[#D9DFD9]'
    }
  ];

  const errorState = error ? getApiErrorState(error, 'daftar pengajuan') : null;

  return (
    <div className="space-y-4">
      {/* 1. Header Toolbar & Compact 6-KPI Summary Strip */}
      <section
        aria-label="Ringkasan status pengajuan"
        className="rounded-2xl border border-[#D9DFD9] bg-white p-3.5 shadow-xs sm:px-5 sm:py-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8ECE8] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {profileLoading ? (
              <>
                <div
                  className="h-6 w-56 animate-pulse rounded-md bg-[#E8ECE8]"
                  aria-label="Memuat ringkasan akun"
                />
                <div className="h-5 w-36 animate-pulse rounded-md bg-[#E8F2EE]" />
              </>
            ) : (
              <>
                <h1 className="text-base font-bold tracking-tight text-[#17191B]">
                  {actorConfig.heading}
                </h1>
                <span className="inline-flex h-5 items-center rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 text-[11px] font-bold text-[#173B32]">
                  {actorConfig.badge}
                </span>
              </>
            )}
            {summary && (
              <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
                {summary.total} Pengajuan
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {profileLoading ? (
              <div className="h-8 w-36 animate-pulse rounded-lg bg-[#E8ECE8]" />
            ) : (
              <Link
                href={actorConfig.ctaHref}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#17191B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
              >
                <PlusCircle size={13} className="shrink-0" aria-hidden="true" />
                <span>{actorConfig.ctaLabel}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Compact Single-Row Metric Strip */}
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            const isSelected = statusFilter === card.filterValue;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => {
                  updateList({ page: null, status: card.filterValue });
                }}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border px-3 py-2 text-left transition-all ${
                  isSelected
                    ? 'border-[#245C4D] bg-white ring-1 ring-[#245C4D]/25'
                    : 'border-[#D9DFD9] bg-[#FCFDFC] hover:border-[#245C4D] hover:bg-white hover:shadow-xs'
                }`}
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
                    {loading && !summary ? '—' : card.value}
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
              </button>
            );
          })}
        </div>
      </section>

      {/* Attention / Action Needed Banner (Concise) */}
      {attentionBookings.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F2C9C4] bg-[#FDECEB]/70 px-4 py-2.5 text-xs text-[#B42318]">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-[#B42318]" />
            <span>
              Ada <strong>{attentionBookings.length}</strong> pengajuan yang memerlukan tindakan Anda segera.
            </span>
          </div>
          <button
            type="button"
            onClick={() => updateList({ page: null, status: 'DRAFT,REVISION_REQUESTED,AWAITING_PAYMENT' })}
            className="font-bold underline hover:text-[#7A1910]"
          >
            Lihat Antrean
          </button>
        </div>
      )}

      {/* 2. Primary Bookings Table Section */}
      <section className="overflow-hidden rounded-2xl border border-[#D9DFD9] bg-white shadow-xs">
        <div className="space-y-2.5 border-b border-[#E1E5E1] bg-[#F8F9F7] p-3.5 sm:px-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[#17191B]">Daftar Pengajuan Saya</h2>
              {meta && (
                <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-white px-2 text-[11px] font-bold text-[#17191B]">
                  {meta.total}
                </span>
              )}
            </div>

            <div className="flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#D9DFD9] bg-white p-0.5">
              {QUICK_TABS.map((tab) => {
                const active = statusFilter === tab.status;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      updateList({ page: null, status: tab.status });
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#17191B] text-white'
                        : 'text-[#505759] hover:bg-[#F4F5F2] hover:text-[#17191B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search + Select + Reload Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                size={13}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#626A6C]"
                aria-hidden="true"
              />
              <input
                id="dashboard-booking-search"
                name="q"
                type="search"
                value={searchQuery}
                onChange={(e) => updateList({ page: null, q: e.target.value })}
                maxLength={120}
                aria-label="Cari pengajuan"
                placeholder="Cari kode BK, kegiatan, atau gedung..."
                className="h-8 w-full rounded-lg border border-[#D9DFD9] bg-white pl-8 pr-3 text-xs text-[#17191B] placeholder:text-[#626A6C] focus:border-[#245C4D] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <label htmlFor="booking-status-filter" className="sr-only">
                Filter status pengajuan
              </label>
              <select
                id="booking-status-filter"
                value={statusFilter}
                onChange={(event) => {
                  updateList({ page: null, status: event.target.value });
                }}
                className="h-8 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none"
              >
                <option value="">Semua status</option>
                <option value="DRAFT,SUBMITTED,UNDER_REVIEW,REVISION_REQUESTED,AWAITING_APPROVAL,AWAITING_PAYMENT">
                  Draf / sedang diproses
                </option>
                <option value="DRAFT,REVISION_REQUESTED,AWAITING_PAYMENT">
                  Perlu tindakan saya
                </option>
                <option value="CONFIRMED">Disetujui</option>
                <option value="COMPLETED">Selesai</option>
                <option value="REJECTED">Ditolak</option>
                <option value="CANCELLED,EXPIRED">Dibatalkan / kedaluwarsa</option>
              </select>

              <button
                type="button"
                onClick={reload}
                disabled={refreshing}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2] disabled:opacity-50"
              >
                <RotateCcw size={12} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <p role="status" className="p-8 text-center text-xs text-[#626A6C]">
            Memuat daftar pengajuan…
          </p>
        ) : error ? (
          <div role="alert" className="p-8 text-center">
            <p className="mb-1.5 text-sm font-bold text-[#17191B]">{errorState.title}</p>
            <p className="mx-auto mb-4 max-w-md text-xs text-[#626A6C]">{errorState.message}</p>
            {error.requestId && (
              <p className="mb-3 font-mono text-[11px] text-[#626A6C]">Referensi: {error.requestId}</p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {error.status === 401 && (
                <Link
                  href="/masuk"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <LogIn size={14} aria-hidden="true" />
                  <span>Masuk ke Akun Pemohon</span>
                </Link>
              )}
              {errorState.canRetry && (
                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              )}
            </div>
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold text-[#17191B]">Belum ada pengajuan pada kategori ini</p>
            <p className="mt-1 mb-4 text-xs text-[#626A6C]">
              Pilih gedung pada katalog fasilitas untuk memeriksa jadwal dan membuat pengajuan baru.
            </p>
            <Link
              href={actorConfig.ctaHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
            >
              <span>Buka Katalog Gedung</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< 768px) */}
            <ul className="divide-y divide-[#E1E5E1] md:hidden">
              {bookings.map((booking) => {
                const nextStep = getBookingNextStepCopy(booking.status);
                return (
                  <li key={booking.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-bold tracking-tight text-[#245C4D] whitespace-nowrap">
                          {booking.publicReference}
                        </span>
                        <h3 className="mt-0.5 text-sm font-bold text-[#17191B]">
                          {booking.eventName}
                        </h3>
                      </div>
                      <div className="shrink-0">
                        <StatusBadge status={booking.status} />
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-[#626A6C]">
                      <p className="flex items-center gap-1.5 font-semibold text-[#17191B]">
                        <Building2 size={13} className="shrink-0 text-[#245C4D]" aria-hidden="true" />
                        <span className="truncate">{booking.building?.name ?? 'Gedung tidak tersedia'}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar size={13} className="shrink-0 text-[#245C4D]" aria-hidden="true" />
                        <span className="whitespace-nowrap">Mulai: {formatBookingDate(booking.startsAt)}</span>
                      </p>
                    </div>

                    <p className="rounded-lg bg-[#F4F5F2] px-3 py-2 text-[11px] text-[#505759]">
                      <strong className="text-[#17191B]">{nextStep.title}</strong>
                    </p>

                    <Link
                      href={'/dashboard/' + booking.id + detailSuffix}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                    >
                      <span>Detail &amp; Tindak Lanjut</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[980px] border-collapse text-left text-xs">
                <thead className="border-b border-[#E1E5E1] bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#505759]">
                  <tr>
                    <th scope="col" className="w-[190px] min-w-[190px] px-4 py-3 whitespace-nowrap">Referensi</th>
                    <th scope="col" className="min-w-[240px] px-4 py-3">Kegiatan &amp; Tindak Lanjut</th>
                    <th scope="col" className="w-[180px] min-w-[180px] px-4 py-3 whitespace-nowrap">Gedung</th>
                    <th scope="col" className="w-[170px] min-w-[170px] px-4 py-3 whitespace-nowrap">Jadwal Mulai (WIB)</th>
                    <th scope="col" className="w-[140px] min-w-[140px] px-4 py-3 whitespace-nowrap">Status</th>
                    <th scope="col" className="w-[100px] min-w-[100px] px-4 py-3 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5E1]">
                  {bookings.map((booking) => {
                    const nextStep = getBookingNextStepCopy(booking.status);
                    return (
                      <tr key={booking.id} className="transition-colors hover:bg-[#F8F9F7]">
                        <td className="w-[190px] min-w-[190px] px-4 py-3 align-top whitespace-nowrap">
                          <span className="block font-mono text-xs font-bold tracking-tight text-[#17191B] whitespace-nowrap">
                            {booking.publicReference}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[#626A6C] whitespace-nowrap">
                            {formatBookingDate(booking.createdAt)}
                          </span>
                        </td>
                        <td className="min-w-[240px] px-4 py-3 align-top">
                          <p className="font-bold text-[#17191B]">{booking.eventName}</p>
                          <p className="mt-0.5 text-[11px] text-[#626A6C]">{nextStep.title}</p>
                        </td>
                        <td className="w-[180px] min-w-[180px] px-4 py-3 align-top font-semibold text-[#17191B] whitespace-nowrap">
                          <span className="block truncate font-semibold text-[#17191B]">{booking.building?.name ?? 'Gedung tidak tersedia'}</span>
                          <span className="mt-0.5 inline-block rounded bg-[#F4F5F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#626A6C] whitespace-nowrap">
                            {booking.bookingType === 'RENTAL' ? 'Penyewaan Umum' : 'Peminjaman Internal'}
                          </span>
                        </td>
                        <td className="w-[170px] min-w-[170px] px-4 py-3 align-top font-mono text-xs text-[#17191B] whitespace-nowrap">
                          {formatBookingDate(booking.startsAt)}
                        </td>
                        <td className="w-[140px] min-w-[140px] px-4 py-3 align-top whitespace-nowrap">
                          <StatusBadge status={booking.status} />
                        </td>
                        <td className="w-[100px] min-w-[100px] px-4 py-3 align-top text-right whitespace-nowrap">
                          <Link
                            href={'/dashboard/' + booking.id + detailSuffix}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-[#F4F5F2]"
                          >
                            <span>Detail</span>
                            <ArrowRight size={12} aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {meta?.totalPages > 1 && (
              <nav
                aria-label="Halaman pengajuan"
                className="flex items-center justify-between gap-3 border-t border-[#E1E5E1] px-4 py-3"
              >
                <span className="text-xs font-medium text-[#626A6C]">
                  Halaman {page} dari {meta.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateList({ page: Math.max(1, page - 1) })}
                    disabled={page <= 1}
                    className="inline-flex h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={() => updateList({ page: Math.min(meta.totalPages, page + 1) })}
                    disabled={page >= meta.totalPages}
                    className="inline-flex h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      {/* 3. Operational Calendar (7 cols) + Action Needed & Actor Guide (5 cols) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 7 Columns: Compact FullCalendar Widget */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
                  <CalendarDays size={15} />
                </span>
                <h2 className="text-sm font-bold text-[#17191B]">Kalender Kegiatan Saya</h2>
              </div>

              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.prev()}
                  className="inline-flex h-11 w-11 sm:h-7 sm:w-7 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                  aria-label="Periode sebelumnya"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.today()}
                  className="h-11 sm:h-7 rounded-lg border border-[#D9DFD9] bg-white px-2 text-[11px] font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => calendarRef.current?.getApi()?.next()}
                  className="inline-flex h-11 w-11 sm:h-7 sm:w-7 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                  aria-label="Periode berikutnya"
                >
                  <ChevronRight size={14} />
                </button>
                <span className="order-last basis-full text-xs font-bold capitalize sm:order-none sm:basis-auto text-[#17191B]">
                  {calendarTitle || 'Kalender'}
                </span>

                <div className="ml-1 inline-flex rounded-lg border border-[#D9DFD9] bg-[#F4F5F2] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleCalendarViewChange('dayGridMonth')}
                    className={`min-h-11 sm:min-h-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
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
                    className={`min-h-11 sm:min-h-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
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

            <div className="vc-calendar mt-3 min-w-0 overflow-x-auto text-xs">
              <FullCalendar
                ref={calendarRef}
                plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin]}
                initialView={calendarView}
                locale={idLocale}
                timeZone="UTC"
                headerToolbar={false}
                height="auto"
                contentHeight={310}
                expandRows={false}
                dayMaxEvents={2}
                allDaySlot={false}
                slotMinTime="07:00:00"
                slotMaxTime="21:00:00"
                slotDuration="01:00:00"
                events={calendarEvents}
                datesSet={(info) => {
                  setCalendarTitle(info.view.title);
                }}
                eventClick={(info) => {
                  info.jsEvent.preventDefault();
                  if (info.event.id) {
                    router.push(`/dashboard/${info.event.id}`);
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
                <span>Perlu Tindakan</span>
              </span>
            </div>
            <Link
              href="/jadwal"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#245C4D] hover:underline"
            >
              <span>Cek Ketersediaan Semua Gedung</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>

        {/* Right 5 Columns: Action Needed + Actor Rules */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Card A: Perlu Tindak Lanjut Anda */}
          <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FBF4E2] text-[#854D0E]">
                  <AlertTriangle size={14} />
                </span>
                <h2 className="text-sm font-bold text-[#17191B]">Perlu Tindak Lanjut Anda</h2>
              </div>
              <span className="rounded-md bg-[#F4F5F2] px-2 py-0.5 text-[11px] font-bold text-[#17191B]">
                {attentionBookings.length}
              </span>
            </div>

            <div className="mt-2.5 divide-y divide-[#E1E5E1]">
              {attentionBookings.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-5 text-xs text-[#626A6C]">
                  <CheckCircle2 size={15} className="text-[#245C4D]" />
                  <span>Tidak ada pengajuan yang menunggu tindakan Anda.</span>
                </div>
              ) : (
                attentionBookings.slice(0, 3).map((item) => (
                  <div key={item.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold tracking-tight text-[#17191B] whitespace-nowrap">
                            {item.publicReference}
                          </span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[#17191B]">
                          {item.eventName}
                        </p>
                        <p className="truncate text-[11px] text-[#626A6C]">
                          {item.building?.name}
                        </p>
                      </div>
                      <Link
                        href={`/dashboard/${item.id}`}
                        className="inline-flex h-7 shrink-0 items-center rounded-lg border border-[#D9DFD9] bg-[#F8F9F7] px-2.5 text-[11px] font-semibold text-[#17191B] hover:bg-[#17191B] hover:text-white"
                      >
                        Proses
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Card B: Panduan Layanan Sesuai Akun */}
          <div className="flex flex-1 flex-col justify-between rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            {profileLoading ? (
              <div className="space-y-3" aria-label="Memuat ketentuan layanan">
                <div className="h-6 w-48 animate-pulse rounded-md bg-[#E8ECE8]" />
                <div className="h-4 w-full animate-pulse rounded bg-[#F4F5F2]" />
                <div className="h-4 w-11/12 animate-pulse rounded bg-[#F4F5F2]" />
                <div className="h-4 w-4/5 animate-pulse rounded bg-[#F4F5F2]" />
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
                        <ShieldCheck size={14} />
                      </span>
                      <h2 className="text-sm font-bold text-[#17191B]">{actorConfig.rulesTitle}</h2>
                    </div>
                    <Link
                      href="/prosedur"
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-[#245C4D] hover:underline"
                    >
                      <span>Prosedur</span>
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>

                  <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#3B4042]">
                    {actorConfig.rules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E8F2EE] text-[10px] font-bold text-[#173B32]">
                          {idx + 1}
                        </span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 border-t border-[#E1E5E1] pt-2.5">
                  <Link
                    href={actorConfig.ctaHref}
                    className="flex items-center justify-between text-xs font-semibold text-[#17191B] hover:text-[#245C4D]"
                  >
                    <span>{actorConfig.ctaLabel} Sekarang</span>
                    <ArrowUpRight size={13} />
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

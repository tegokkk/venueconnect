'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import {
  Search,
  Filter,
  RotateCcw,
  ArrowUpRight,
  Calendar,
  Users,
  Building2,
  CreditCard,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  Send
} from 'lucide-react';

import StatusBadge from '@/components/booking/status-badge';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  formatIDR,
  formatWibDateTime
} from '@/lib/booking-constants';
import {
  getAdminBookings,
  getAdminBuildings,
  reviewAdminBooking,
  completeAdminBooking
} from '@/lib/api-client';
import { formatErrorMessage } from '@/lib/error-utils';

const PAYMENT_STATUS_BADGE = {
  UNPAID: {
    label: 'Belum Dibayar',
    className: 'border-[#E9D7A7] bg-[#FBF4E2] text-[#854D0E]'
  },
  PENDING_VERIFICATION: {
    label: 'Menunggu Verifikasi Bayar',
    className: 'border-[#C7DDF4] bg-[#EDF5FD] text-[#1D4ED8]'
  },
  VERIFIED: {
    label: 'Lunas Terverifikasi',
    className: 'border-[#B9DEC9] bg-[#E8F6EE] text-[#166534]'
  },
  FAILED: {
    label: 'Bukti Ditolak',
    className: 'border-[#F2C9C4] bg-[#FDECEB] text-[#B42318]'
  },
  REFUNDED: {
    label: 'Dikembalikan',
    className: 'border-[#D9DFD9] bg-[#F2F4F2] text-[#505759]'
  }
};

function formatDurationLabel(startsAt, endsAt) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const diffMs = end.getTime() - start.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return '-';
  const totalHours = Math.round((diffMs / 3_600_000) * 10) / 10;
  if (totalHours >= 24) {
    const days = Math.floor(totalHours / 24);
    const remHours = Math.round(totalHours % 24);
    return remHours > 0 ? `${days} hari ${remHours} jam` : `${days} hari`;
  }
  return `${totalHours} jam`;
}

function getHandoverState(booking) {
  const now = new Date();
  const endsAt = new Date(booking.endsAt);
  const handover = booking.usageHandover;
  const isOverdue = booking.status === 'CONFIRMED' && endsAt < now && !handover?.keyReturnedAt;

  if (handover?.keyReturnedAt) {
    return {
      code: 'RETURNED',
      label: 'Kunci Dikembalikan',
      className: 'border-[#B9DEC9] bg-[#E8F6EE] text-[#166534]'
    };
  }
  if (handover?.keyGivenAt) {
    if (isOverdue) {
      return {
        code: 'OVERDUE_IN_USE',
        label: 'Terlambat Dikembalikan',
        className: 'border-[#F2C9C4] bg-[#FDECEB] text-[#B42318]'
      };
    }
    return {
      code: 'IN_USE',
      label: 'Sedang Digunakan',
      className: 'border-[#C7DDF4] bg-[#EDF5FD] text-[#1D4ED8]'
    };
  }
  if (isOverdue) {
    return {
      code: 'OVERDUE_NO_HANDOVER',
      label: 'Jadwal Terlewat',
      className: 'border-[#F2C9C4] bg-[#FDECEB] text-[#B42318]'
    };
  }
  return {
    code: 'WAITING_HANDOVER',
    label: 'Belum Diserahkan',
    className: 'border-[#E9D7A7] bg-[#FBF4E2] text-[#854D0E]'
  };
}

export default function AdminBookingsManager({
  title = 'Daftar Pengajuan',
  subtitle = 'Pantau, saring, dan tindak lanjuti pengajuan yang masuk.',
  defaultBookingType = '',
  lockedBookingType = false,
  defaultStatusGroup = 'ALL',
  defaultStatus = '',
  statusOptions = [
    'SUBMITTED',
    'UNDER_REVIEW',
    'REVISION_REQUESTED',
    'AWAITING_APPROVAL',
    'AWAITING_PAYMENT',
    'CONFIRMED',
    'COMPLETED',
    'REJECTED',
    'CANCELLED',
    'EXPIRED'
  ],
  showPaymentColumn = false,
  showHandoverColumn = false,
  quickFilterTabs = null,
  onMutateSuccess = null
}) {
  const [status, setStatus] = useState(defaultStatus);
  const [statusGroup, setStatusGroup] = useState(defaultStatusGroup);
  const [bookingType, setBookingType] = useState(defaultBookingType);
  const [category, setCategory] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [sort, setSort] = useState('createdAt_desc');
  const [page, setPage] = useState(1);
  const [activeTabId, setActiveTabId] = useState(quickFilterTabs?.[0]?.id || 'ALL');
  const [handoverClientFilter, setHandoverClientFilter] = useState('');

  const [busyBookingId, setBusyBookingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [pendingQuickAction, setPendingQuickAction] = useState(null);
  const [quickActionNote, setQuickActionNote] = useState('');

  const { data: buildingsPayload } = useSWR('admin-buildings-filter-list', () =>
    getAdminBuildings({ page: 1, pageSize: 100 })
  );
  const buildings = buildingsPayload?.data || [];

  const swrKey = [
    'admin-bookings-manager',
    page,
    status,
    statusGroup,
    handoverClientFilter,
    bookingType,
    category,
    buildingId,
    startDate,
    endDate,
    appliedSearch,
    sort
  ];

  const { data: bookingsPayload, error, isLoading, mutate } = useSWR(swrKey, () =>
    getAdminBookings({
      page,
      pageSize: 15,
      status: status || undefined,
      statusGroup: !status ? statusGroup : undefined,
      handoverStage: handoverClientFilter || undefined,
      bookingType: bookingType || undefined,
      category: category || undefined,
      buildingId: buildingId || undefined,
      startDate: startDate ? new Date(`${startDate}T00:00:00+07:00`).toISOString() : undefined,
      endDate: endDate ? new Date(`${endDate}T23:59:59+07:00`).toISOString() : undefined,
      search: appliedSearch || undefined,
      sort
    })
  );

  const rows = bookingsPayload?.data || [];
  const meta = bookingsPayload?.meta || { total: 0, page: 1, totalPages: 1 };

  function handleApplyQuickTab(tab) {
    setActiveTabId(tab.id);
    if (tab.status !== undefined) setStatus(tab.status);
    if (tab.statusGroup !== undefined) setStatusGroup(tab.statusGroup);
    if (tab.bookingType !== undefined && !lockedBookingType) setBookingType(tab.bookingType);
    if (tab.category !== undefined) setCategory(tab.category);
    if (tab.handoverFilter !== undefined) setHandoverClientFilter(tab.handoverFilter);
    if (tab.sort !== undefined) setSort(tab.sort);
    setPage(1);
  }

  function handleResetFilters() {
    setStatus(defaultStatus);
    setStatusGroup(defaultStatusGroup);
    if (!lockedBookingType) setBookingType(defaultBookingType);
    setCategory('');
    setBuildingId('');
    setStartDate('');
    setEndDate('');
    setSearchInput('');
    setAppliedSearch('');
    setHandoverClientFilter('');
    setSort('createdAt_desc');
    setActiveTabId(quickFilterTabs?.[0]?.id || 'ALL');
    setPage(1);
  }

  function promptQuickReview(booking, action, label) {
    setQuickActionNote('');
    setPendingQuickAction({ type: 'REVIEW', booking, action, label });
  }

  function promptQuickComplete(booking) {
    setQuickActionNote('');
    setPendingQuickAction({ type: 'COMPLETE', booking, label: 'Selesaikan Penggunaan' });
  }

  async function executeQuickAction() {
    if (!pendingQuickAction) return;
    const { type, booking, action, label } = pendingQuickAction;
    setBusyBookingId(booking.id);
    setFeedback(null);
    try {
      if (type === 'COMPLETE') {
        await completeAdminBooking(booking.id);
        setFeedback({
          type: 'success',
          message: `Pengajuan ${booking.publicReference} telah ditandai Selesai (COMPLETED).`
        });
      } else {
        const finalNote = quickActionNote.trim() || `Diproses cepat (${label}) melalui panel admin.`;
        await reviewAdminBooking(booking.id, action, finalNote);
        setFeedback({
          type: 'success',
          message: `Pengajuan ${booking.publicReference} berhasil diperbarui (${label}).`
        });
      }
      setPendingQuickAction(null);
      setQuickActionNote('');
      await mutate();
      onMutateSuccess?.();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: formatErrorMessage(err, 'Gagal memperbarui status pengajuan.')
      });
      setPendingQuickAction(null);
    } finally {
      setBusyBookingId(null);
    }
  }

  const hasActiveFilters = Boolean(
    status !== defaultStatus ||
      (!lockedBookingType && bookingType !== defaultBookingType) ||
      category ||
      buildingId ||
      startDate ||
      endDate ||
      appliedSearch ||
      handoverClientFilter ||
      sort !== 'createdAt_desc'
  );

  return (
    <section className="rounded-2xl border border-[#D9DFD9] bg-white shadow-xs">
      {/* Header & Quick Filter Tabs */}
      <div className="border-b border-[#E1E5E1] px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-[#17191B]">{title}</h2>
              <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
                {meta.total} data
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#626A6C]">{subtitle}</p>
          </div>

          {quickFilterTabs && quickFilterTabs.length > 0 && (
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E1E5E1] bg-[#F4F5F2] p-1">
              {quickFilterTabs.map((tab) => {
                const active = activeTabId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleApplyQuickTab(tab)}
                    className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#17191B] text-white shadow-xs'
                        : 'text-[#505759] hover:bg-white/80 hover:text-[#17191B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Unified Search & Multi-Filter Toolbar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
          className="mt-3.5 rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-2.5"
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#626A6C]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode BK, pemohon, acara, gedung..."
                aria-label="Cari pengajuan"
                className="h-9 w-full rounded-lg border border-[#D9DFD9] bg-white pl-8 pr-3 text-xs text-[#17191B] placeholder:text-[#626A6C] focus:border-[#245C4D] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter status pengajuan"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-medium text-[#17191B] focus:border-[#245C4D] focus:outline-none"
              >
                <option value="">Semua Status</option>
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st] || st}
                  </option>
                ))}
              </select>
            </div>

            {!lockedBookingType && (
              <div className="lg:col-span-2">
                <select
                  aria-label="Filter jenis pengajuan"
                  value={bookingType}
                  onChange={(e) => {
                    setBookingType(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 w-full rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-medium text-[#17191B] focus:border-[#245C4D] focus:outline-none"
                >
                  <option value="">Peminjaman &amp; Sewa</option>
                  <option value="INTERNAL">Peminjaman Internal</option>
                  <option value="RENTAL">Penyewaan Umum</option>
                </select>
              </div>
            )}

            <div className="lg:col-span-2">
              <select
                aria-label="Filter gedung"
                value={buildingId}
                onChange={(e) => {
                  setBuildingId(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-medium text-[#17191B] focus:border-[#245C4D] focus:outline-none"
              >
                <option value="">Semua Gedung</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {lockedBookingType && bookingType === 'INTERNAL' && (
              <div className="lg:col-span-2">
                <select
                  aria-label="Filter kategori sivitas"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 w-full rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-medium text-[#17191B] focus:border-[#245C4D] focus:outline-none"
                >
                  <option value="">Mahasiswa &amp; Pegawai</option>
                  <option value="MAHASISWA">Mahasiswa</option>
                  <option value="DOSEN_PEGAWAI">Dosen / Pegawai</option>
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5 sm:col-span-2 lg:col-span-2">
              <select
                aria-label="Urutan daftar"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="h-9 min-w-0 flex-1 rounded-lg border border-[#D9DFD9] bg-white px-2 text-xs font-medium text-[#17191B] focus:border-[#245C4D] focus:outline-none"
              >
                <option value="createdAt_desc">Terbaru Diajukan</option>
                <option value="startsAt_asc">Jadwal Terdekat</option>
                <option value="startsAt_desc">Jadwal Terjauh</option>
                <option value="createdAt_asc">Terlama Diajukan</option>
              </select>
              <button
                type="submit"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#17191B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
              >
                <Filter size={12} />
                <span>Cari</span>
              </button>
            </div>
          </div>

          {/* Compact Date Range & Filter Status Footer */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EAE6] pt-2 text-xs text-[#626A6C]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#505759]">
                <Calendar size={12} className="text-[#245C4D]" />
                <span>Tanggal Pemakaian:</span>
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Tanggal mulai"
                className="h-7 rounded-md border border-[#D9DFD9] bg-white px-2 text-[11px] text-[#17191B] focus:border-[#245C4D] focus:outline-none"
              />
              <span className="text-[11px]">s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Tanggal selesai"
                className="h-7 rounded-md border border-[#D9DFD9] bg-white px-2 text-[11px] text-[#17191B] focus:border-[#245C4D] focus:outline-none"
              />
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                    setPage(1);
                  }}
                  className="text-[11px] font-semibold text-[#B42318] hover:underline"
                >
                  Hapus Tanggal
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D9DFD9] bg-white px-2.5 text-[11px] font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
              >
                <RotateCcw size={11} />
                <span>Reset Semua Filter</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mx-4 mt-3 flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:mx-6 ${
            feedback.type === 'error'
              ? 'border-[#F2C9C4] bg-[#FDECEB] text-[#B42318]'
              : 'border-[#B9DEC9] bg-[#E8F6EE] text-[#166534]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-3 font-bold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Data Table */}
      {isLoading ? (
        <div className="space-y-2.5 p-4 sm:p-6">
          {[1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="h-14 animate-pulse rounded-xl bg-[#F4F5F2]" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 text-center">
          <p className="text-sm font-semibold text-[#B42318]">
            {formatErrorMessage(error, 'Gagal memuat daftar pengajuan.')}
          </p>
          <button
            type="button"
            onClick={() => mutate()}
            className="mt-3 rounded-xl bg-[#17191B] px-4 py-2 text-xs font-semibold text-white"
          >
            Muat Ulang
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-bold text-[#17191B]">Tidak ada pengajuan yang sesuai kriteria</p>
          <p className="mt-1 text-xs text-[#626A6C]">
            Ubah kata kunci pencarian atau setel ulang filter untuk menampilkan seluruh data.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-white px-3.5 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <RotateCcw size={13} />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E1E5E1] bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  <th className="py-3 pl-5 pr-3">Referensi &amp; Acara</th>
                  <th className="px-3 py-3">Pemohon &amp; Kontak</th>
                  <th className="px-3 py-3">Gedung &amp; Fasilitas</th>
                  <th className="px-3 py-3">Jadwal &amp; Durasi (WIB)</th>
                  {(showPaymentColumn || bookingType === 'RENTAL') && (
                    <th className="px-3 py-3">Biaya &amp; Pembayaran</th>
                  )}
                  {showHandoverColumn && (
                    <th className="px-3 py-3">Penyerahan / Kunci</th>
                  )}
                  <th className="px-3 py-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5E1] text-xs">
                {rows.map((booking) => {
                  const latestPayment = booking.payments?.[0] || null;
                  const paymentBadge = latestPayment
                    ? PAYMENT_STATUS_BADGE[latestPayment.status] || {
                        label: latestPayment.status,
                        className: 'border-[#D9DFD9] bg-[#F4F5F2] text-[#505759]'
                      }
                    : null;
                  const handoverState = getHandoverState(booking);
                  const isBusy = busyBookingId === booking.id;
                  const facilitiesCount = Array.isArray(booking.requestedFacilities)
                    ? booking.requestedFacilities.length
                    : 0;

                  return (
                    <tr key={booking.id} className="transition-colors hover:bg-[#F4F5F2]/55">
                      {/* Reference & Event */}
                      <td className="py-3.5 pl-5 pr-3 align-top">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#17191B]">
                            {booking.publicReference}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              booking.bookingType === 'RENTAL'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {booking.bookingType === 'RENTAL' ? 'Sewa' : 'Pinjam'}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 max-w-[230px] font-bold text-[#17191B]">
                          {booking.eventName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#626A6C]">
                          Diajukan: {formatWibDateTime(booking.createdAt)}
                        </p>
                      </td>

                      {/* Requester & Contact */}
                      <td className="px-3 py-3.5 align-top">
                        <p className="font-semibold text-[#17191B]">
                          {booking.requester?.name || 'Pemohon Terdaftar'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#626A6C]">
                          {booking.requester?.email || '-'}
                        </p>
                        {booking.requester?.phone && (
                          <p className="text-[11px] text-[#626A6C]">{booking.requester.phone}</p>
                        )}
                        <span className="mt-1 inline-block rounded-md border border-[#E1E5E1] bg-[#F8F9F7] px-2 py-0.5 text-[10px] font-semibold text-[#3B4042]">
                          {CATEGORY_LABELS[booking.applicantCategory] || booking.applicantCategory}
                        </span>
                      </td>

                      {/* Building, Capacity & Facilities */}
                      <td className="px-3 py-3.5 align-top">
                        <p className="flex items-center gap-1.5 font-semibold text-[#17191B]">
                          <Building2 size={13} className="shrink-0 text-[#245C4D]" />
                          <span>{booking.building?.name || '-'}</span>
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#626A6C]">
                          {booking.attendeeCount != null && (
                            <span className="inline-flex items-center gap-1">
                              <Users size={11} />
                              <span>{booking.attendeeCount} peserta</span>
                            </span>
                          )}
                          {facilitiesCount > 0 && (
                            <span className="rounded bg-[#E8F2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#173B32]">
                              +{facilitiesCount} fasilitas
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Schedule & Duration */}
                      <td className="px-3 py-3.5 align-top text-[#3B4042]">
                        <p className="font-semibold text-[#17191B]">
                          {formatWibDateTime(booking.startsAt)}
                        </p>
                        <p className="text-[11px] text-[#626A6C]">
                          s/d {formatWibDateTime(booking.endsAt)}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#F4F5F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#505759]">
                          <Clock size={10} />
                          <span>Durasi: {formatDurationLabel(booking.startsAt, booking.endsAt)}</span>
                        </span>
                      </td>

                      {/* Payment Column (for Rental or when enabled) */}
                      {(showPaymentColumn || bookingType === 'RENTAL') && (
                        <td className="px-3 py-3.5 align-top">
                          {booking.bookingType === 'RENTAL' ? (
                            <div className="space-y-1">
                              <p className="font-bold text-[#17191B]">
                                {booking.rateSnapshot?.amount
                                  ? formatIDR(booking.rateSnapshot.amount)
                                  : latestPayment?.amount
                                    ? formatIDR(latestPayment.amount)
                                    : 'Tarif belum terbit'}
                              </p>
                              {paymentBadge ? (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${paymentBadge.className}`}
                                >
                                  <CreditCard size={10} />
                                  <span>{paymentBadge.label}</span>
                                </span>
                              ) : (
                                <span className="inline-block text-[11px] text-[#626A6C]">
                                  Menunggu persetujuan berkas
                                </span>
                              )}
                              {booking.paymentDueAt && booking.status === 'AWAITING_PAYMENT' && (
                                <p className="text-[10px] font-medium text-[#B42318]">
                                  Tenggat: {formatWibDateTime(booking.paymentDueAt)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="inline-block rounded-md bg-[#E8F2EE] px-2 py-0.5 text-[10px] font-semibold text-[#173B32]">
                              Bebas Biaya (Internal)
                            </span>
                          )}
                        </td>
                      )}

                      {/* Handover Column */}
                      {showHandoverColumn && (
                        <td className="px-3 py-3.5 align-top">
                          {booking.status === 'CONFIRMED' || booking.status === 'COMPLETED' ? (
                            <div className="space-y-1">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${handoverState.className}`}
                              >
                                <KeyRound size={10} />
                                <span>{handoverState.label}</span>
                              </span>
                              {booking.usageHandover?.keyGivenAt && (
                                <p className="text-[10px] text-[#626A6C]">
                                  Ambil: {formatWibDateTime(booking.usageHandover.keyGivenAt)}
                                </p>
                              )}
                              {booking.usageHandover?.keyReturnedAt && (
                                <p className="text-[10px] text-[#166534]">
                                  Kembali: {formatWibDateTime(booking.usageHandover.keyReturnedAt)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#626A6C]">Belum tahap serah-terima</span>
                          )}
                        </td>
                      )}

                      {/* Status Badge */}
                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <StatusBadge status={booking.status} />
                      </td>

                      {/* Quick Actions */}
                      <td className="py-3.5 pl-3 pr-5 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {booking.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => promptQuickReview(booking, 'START_REVIEW', 'Mulai Tinjauan')}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#C7DDF4] bg-[#EDF5FD] px-2.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-50"
                            >
                              <Play size={11} />
                              <span>Tinjau</span>
                            </button>
                          )}

                          {booking.status === 'UNDER_REVIEW' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                promptQuickReview(
                                  booking,
                                  booking.applicantCategory === 'MAHASISWA' ? 'CONFIRM_STUDENT' : 'FORWARD',
                                  booking.applicantCategory === 'MAHASISWA'
                                    ? 'Konfirmasi Peminjaman Mahasiswa'
                                    : 'Teruskan ke Approver'
                                )
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#B9DEC9] bg-[#E8F6EE] px-2.5 text-[11px] font-semibold text-[#166534] hover:bg-[#DCFCE7] disabled:opacity-50"
                            >
                              <Send size={11} />
                              <span>
                                {booking.applicantCategory === 'MAHASISWA' ? 'Setujui' : 'Ke Approver'}
                              </span>
                            </button>
                          )}

                          {booking.status === 'CONFIRMED' && booking.usageHandover?.keyReturnedAt && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => promptQuickComplete(booking)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#245C4D] px-2.5 text-[11px] font-semibold text-white hover:bg-[#173B32] disabled:opacity-50"
                            >
                              <CheckCircle2 size={11} />
                              <span>Selesaikan</span>
                            </button>
                          )}

                          <Link
                            href={`/admin/pengajuan/${booking.id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-[11px] font-semibold text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-[#17191B] hover:text-white"
                          >
                            <span>Detail</span>
                            <ArrowUpRight size={12} aria-hidden="true" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E1E5E1] px-4 py-3 text-xs text-[#626A6C] sm:flex-row sm:px-6">
            <span>
              Menampilkan <strong>{rows.length}</strong> dari <strong>{meta.total}</strong> pengajuan · Halaman{' '}
              <strong>{meta.page}</strong> dari <strong>{Math.max(1, meta.totalPages)}</strong>
            </span>
            {meta.totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#D9DFD9] bg-white px-3 py-1.5 font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="rounded-lg border border-[#D9DFD9] bg-white px-3 py-1.5 font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingQuickAction)}
        title={
          pendingQuickAction
            ? `${pendingQuickAction.label} — ${pendingQuickAction.booking.publicReference}?`
            : ''
        }
        description={
          pendingQuickAction
            ? `Konfirmasi tindakan "${pendingQuickAction.label}" untuk kegiatan "${pendingQuickAction.booking.eventName}" pada ${pendingQuickAction.booking.building?.name || 'gedung terkait'}.`
            : ''
        }
        confirmLabel={pendingQuickAction ? `Ya, ${pendingQuickAction.label}` : 'Konfirmasi'}
        cancelLabel="Batal"
        busy={Boolean(busyBookingId)}
        onConfirm={executeQuickAction}
        onCancel={() => {
          setPendingQuickAction(null);
          setQuickActionNote('');
        }}
      >
        {pendingQuickAction?.type === 'REVIEW' && (
          <div className="mt-2">
            <label htmlFor="quick-action-note" className="block text-xs font-bold text-[#17191B]">
              Catatan Pemeriksaan (Opsional)
            </label>
            <textarea
              id="quick-action-note"
              rows={2}
              maxLength={500}
              value={quickActionNote}
              onChange={(e) => setQuickActionNote(e.target.value)}
              placeholder="Tambahkan catatan pemeriksaan bila diperlukan..."
              className="mt-1.5 w-full rounded-xl border border-[#D9DFD9] bg-white px-3 py-2 text-xs text-[#17191B]"
            />
          </div>
        )}
      </ConfirmDialog>
    </section>
  );
}

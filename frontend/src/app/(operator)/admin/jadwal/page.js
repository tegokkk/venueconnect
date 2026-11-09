'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import idLocale from '@fullcalendar/react/locales/id';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Building2,
  ArrowUpRight,
  Clock,
  Users,
  ShieldAlert
} from 'lucide-react';

import StatusBadge from '@/components/booking/status-badge';
import BlocksPanel from '@/app/(operator)/admin/gedung/blocks-panel';
import {
  getAdminBookings,
  getAdminBuildings,
  getBuildingBlocks
} from '@/lib/api-client';
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  formatWibDateTime
} from '@/lib/booking-constants';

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
  if (booking.status === 'AWAITING_PAYMENT') {
    return { bg: '#DBEAFE', border: '#2563EB', text: '#1E40AF' };
  }
  return { bg: '#F3F4F6', border: '#6B7280', text: '#1F2937' };
}

export default function AdminJadwalPage() {
  const calendarRef = useRef(null);
  const [viewMode, setViewMode] = useState('dayGridMonth');
  const [calendarTitle, setCalendarTitle] = useState('');
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [selectedBookingType, setSelectedBookingType] = useState('');
  const [selectedEventItem, setSelectedEventItem] = useState(null);

  const { data: buildingsPayload } = useSWR('admin-jadwal-buildings', () =>
    getAdminBuildings({ page: 1, pageSize: 100 })
  );
  const buildings = buildingsPayload?.data || EMPTY_LIST;

  const selectedBuildingObj = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) || null,
    [buildings, selectedBuildingId]
  );

  const { data: bookingsPayload, isLoading: bookingsLoading } = useSWR(
    ['admin-jadwal-bookings', selectedBuildingId, selectedBookingType, dateRange.startDate, dateRange.endDate],
    () =>
      getAdminBookings({
        page: 1,
        pageSize: 100,
        statusGroup: 'CALENDAR',
        buildingId: selectedBuildingId || undefined,
        bookingType: selectedBookingType || undefined,
        startDate: dateRange.startDate || undefined,
        endDate: dateRange.endDate || undefined,
        sort: 'startsAt_asc'
      })
  );

  const { data: blocksPayload } = useSWR(
    buildings.length > 0
      ? ['admin-jadwal-blocks', selectedBuildingObj?.slug || 'ALL', buildings.length]
      : null,
    async () => {
      if (selectedBuildingObj?.slug) {
        const res = await getBuildingBlocks(selectedBuildingObj.slug, { page: 1, pageSize: 100 });
        return {
          data: (res.data || []).map((blk) => ({ ...blk, buildingName: selectedBuildingObj.name }))
        };
      }
      const targetBuildings = buildings.filter((b) => b.isActive).slice(0, 6);
      const results = await Promise.all(
        targetBuildings.map((b) =>
          getBuildingBlocks(b.slug, { page: 1, pageSize: 50 })
            .then((res) => (res.data || []).map((blk) => ({ ...blk, buildingName: b.name })))
            .catch(() => [])
        )
      );
      return { data: results.flat() };
    }
  );

  const bookings = bookingsPayload?.data || EMPTY_LIST;
  const blocks = blocksPayload?.data || EMPTY_LIST;

  const calendarEvents = useMemo(() => {
    const bookingEvents = bookings.map((b) => {
      const palette = getEventPalette(b);
      const prefix = b.bookingType === 'RENTAL' ? '[Sewa]' : '[Pinjam]';
      const buildingTag = !selectedBuildingId && b.building?.name ? `${b.building.name}: ` : '';
      return {
        id: `booking-${b.id}`,
        title: `${prefix} ${buildingTag}${b.eventName}`,
        start: toWibCalendarDate(b.startsAt),
        end: toWibCalendarDate(b.endsAt),
        backgroundColor: palette.bg,
        borderColor: palette.border,
        textColor: palette.text,
        extendedProps: {
          kind: 'BOOKING',
          booking: b
        }
      };
    });

    const blockEvents = blocks.map((blk) => {
      const buildingTag = !selectedBuildingId && blk.buildingName ? `${blk.buildingName}: ` : '';
      return {
        id: `block-${blk.id}`,
        title: `[BLOKIR] ${buildingTag}${blk.reason}`,
        start: toWibCalendarDate(blk.startsAt),
        end: toWibCalendarDate(blk.endsAt),
        backgroundColor: '#FEE2E2',
        borderColor: '#DC2626',
        textColor: '#991B1B',
        extendedProps: {
          kind: 'BLOCK',
          block: blk
        }
      };
    });

    return [...bookingEvents, ...blockEvents];
  }, [bookings, blocks, selectedBuildingId]);

  function handleViewSwitch(nextView) {
    setViewMode(nextView);
    calendarRef.current?.getApi()?.changeView(nextView);
  }

  return (
    <div className="space-y-6">
      {/* Header & Compact Controls */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#173B32]">
                <CalendarDays size={12} />
                <span>Jadwal &amp; Ketersediaan Ruang</span>
              </span>
            </div>
            <h1 className="mt-1.5 text-lg font-bold text-[#17191B] sm:text-xl">
              Kalender Operasional Gedung &amp; Blokir Jadwal
            </h1>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Periksa kepadatan jadwal peminjaman dan penyewaan (WIB), klik agenda untuk meninjau detail, atau tambahkan blokir jadwal pemeliharaan di bawah.
            </p>
          </div>

          {/* Filter Selects */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih gedung pada kalender"
              value={selectedBuildingId}
              onChange={(e) => {
                setSelectedBuildingId(e.target.value);
                setSelectedEventItem(null);
              }}
              className="h-9 rounded-xl border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none"
            >
              <option value="">Semua Gedung ({buildings.length})</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tipe agenda"
              value={selectedBookingType}
              onChange={(e) => {
                setSelectedBookingType(e.target.value);
                setSelectedEventItem(null);
              }}
              className="h-9 rounded-xl border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none"
            >
              <option value="">Peminjaman &amp; Sewa</option>
              <option value="INTERNAL">Khusus Peminjaman</option>
              <option value="RENTAL">Khusus Penyewaan</option>
            </select>
          </div>
        </div>

        {/* Color Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#E1E5E1] pt-3 text-[11px] font-semibold text-[#505759]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#245C4D] bg-[#E8F2EE]" />
            <span>Peminjaman Terkonfirmasi</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#D97706] bg-[#FEF3C7]" />
            <span>Penyewaan Terkonfirmasi</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#2563EB] bg-[#DBEAFE]" />
            <span>Menunggu Pembayaran</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#6B7280] bg-[#F3F4F6]" />
            <span>Menunggu Tinjauan / Persetujuan</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#DC2626] bg-[#FEE2E2]" />
            <span>Blokir Pemeliharaan (Pilih 1 Gedung)</span>
          </span>
        </div>
      </section>

      {/* Main Calendar + Inspector Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Compact FullCalendar Card (8 columns) */}
        <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs lg:col-span-8">
          {/* Compact Custom Toolbar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => calendarRef.current?.getApi()?.prev()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                aria-label="Periode sebelumnya"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => calendarRef.current?.getApi()?.today()}
                className="h-8 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => calendarRef.current?.getApi()?.next()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9DFD9] bg-white text-[#17191B] hover:bg-[#F4F5F2]"
                aria-label="Periode berikutnya"
              >
                <ChevronRight size={15} />
              </button>
              <h2 className="ml-2 text-sm font-bold capitalize text-[#17191B]">
                {calendarTitle || 'Kalender Jadwal'}
              </h2>
            </div>

            <div className="inline-flex rounded-xl border border-[#D9DFD9] bg-[#F4F5F2] p-0.5">
              <button
                type="button"
                onClick={() => handleViewSwitch('dayGridMonth')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === 'dayGridMonth'
                    ? 'bg-[#17191B] text-white'
                    : 'text-[#505759] hover:text-[#17191B]'
                }`}
              >
                Bulan
              </button>
              <button
                type="button"
                onClick={() => handleViewSwitch('timeGridWeek')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === 'timeGridWeek'
                    ? 'bg-[#17191B] text-white'
                    : 'text-[#505759] hover:text-[#17191B]'
                }`}
              >
                Minggu (Jam)
              </button>
            </div>
          </div>

          {/* FullCalendar Container with Compact Proportions */}
          <div className="vc-calendar text-xs">
            <FullCalendar
              ref={calendarRef}
              plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin]}
              initialView={viewMode}
              locale={idLocale}
              timeZone="UTC"
              headerToolbar={false}
              height="auto"
              contentHeight={420}
              expandRows={false}
              dayMaxEvents={3}
              allDaySlot={false}
              slotMinTime="07:00:00"
              slotMaxTime="22:00:00"
              slotDuration="01:00:00"
              events={calendarEvents}
              datesSet={(info) => {
                setCalendarTitle(info.view.title);
                const nextStart = info.start ? info.start.toISOString() : '';
                const nextEnd = info.end ? info.end.toISOString() : '';
                setDateRange((prev) =>
                  prev.startDate === nextStart && prev.endDate === nextEnd
                    ? prev
                    : { startDate: nextStart, endDate: nextEnd }
                );
              }}
              eventClick={(info) => {
                info.jsEvent.preventDefault();
                setSelectedEventItem(info.event.extendedProps);
              }}
            />
          </div>
        </div>

        {/* Event Inspector & Upcoming Sidebar (4 columns) */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <h3 className="text-sm font-bold text-[#17191B]">Rincian Agenda Terpilih</h3>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Klik salah satu agenda pada kalender untuk melihat ringkasan dan membuka halaman pemeriksaan.
            </p>

            {selectedEventItem?.kind === 'BOOKING' && selectedEventItem.booking ? (
              <div className="mt-4 space-y-3 rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#17191B]">
                    {selectedEventItem.booking.publicReference}
                  </span>
                  <StatusBadge status={selectedEventItem.booking.status} />
                </div>

                <div>
                  <p className="text-sm font-bold text-[#17191B]">
                    {selectedEventItem.booking.eventName}
                  </p>
                  <p className="mt-0.5 text-xs text-[#505759]">
                    {selectedEventItem.booking.bookingType === 'RENTAL'
                      ? 'Penyewaan Umum'
                      : 'Peminjaman Internal'}{' '}
                    ·{' '}
                    {CATEGORY_LABELS[selectedEventItem.booking.applicantCategory] ||
                      selectedEventItem.booking.applicantCategory}
                  </p>
                </div>

                <div className="space-y-1.5 border-t border-[#E1E5E1] pt-2.5 text-xs text-[#3B4042]">
                  <p className="flex items-center gap-1.5">
                    <Building2 size={13} className="text-[#245C4D]" />
                    <span className="font-semibold">
                      {selectedEventItem.booking.building?.name || '-'}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Users size={13} className="text-[#245C4D]" />
                    <span>
                      Pemohon: {selectedEventItem.booking.requester?.name || '-'} (
                      {selectedEventItem.booking.attendeeCount ?? '-'} peserta)
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Clock size={13} className="mt-0.5 shrink-0 text-[#245C4D]" />
                    <span>
                      {formatWibDateTime(selectedEventItem.booking.startsAt)} s/d{' '}
                      {formatWibDateTime(selectedEventItem.booking.endsAt)} WIB
                    </span>
                  </p>
                </div>

                <div className="pt-2">
                  <Link
                    href={`/admin/pengajuan/${selectedEventItem.booking.id}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#17191B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#245C4D]"
                  >
                    <span>Buka Detail &amp; Proses Pengajuan</span>
                    <ArrowUpRight size={13} />
                  </Link>
                </div>
              </div>
            ) : selectedEventItem?.kind === 'BLOCK' && selectedEventItem.block ? (
              <div className="mt-4 space-y-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2]/50 p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#991B1B]">
                  <ShieldAlert size={14} />
                  <span>Blokir Jadwal Gedung</span>
                </div>
                <p className="font-semibold text-[#17191B]">{selectedEventItem.block.reason}</p>
                <p className="text-[#505759]">
                  {formatWibDateTime(selectedEventItem.block.startsAt)} s/d{' '}
                  {formatWibDateTime(selectedEventItem.block.endsAt)} WIB
                </p>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-[#D9DFD9] bg-[#F8F9F7] p-5 text-center text-xs text-[#626A6C]">
                Belum ada agenda yang dipilih. Klik salah satu blok warna pada kalender di sebelah kiri.
              </div>
            )}
          </div>

          {/* Quick Upcoming List */}
          <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#17191B]">
                Daftar Agenda Terjadwal ({bookings.length})
              </h3>
              {bookingsLoading && <span className="text-[11px] text-[#626A6C]">Memuat...</span>}
            </div>
            <div className="mt-3 max-h-64 divide-y divide-[#E1E5E1] overflow-y-auto pr-1">
              {bookings.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#626A6C]">
                  Tidak ada agenda pada filter ini.
                </p>
              ) : (
                bookings.slice(0, 12).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedEventItem({ kind: 'BOOKING', booking: b })}
                    className="w-full py-2.5 text-left transition-colors hover:bg-[#F4F5F2]/60 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#17191B]">
                        {b.eventName}
                      </span>
                      <span className="shrink-0 rounded bg-[#F4F5F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#505759]">
                        {STATUS_LABELS[b.status] || b.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#626A6C]">
                      {b.building?.name} · {formatWibDateTime(b.startsAt)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Building Schedule Block Management */}
      <BlocksPanel />
    </div>
  );
}


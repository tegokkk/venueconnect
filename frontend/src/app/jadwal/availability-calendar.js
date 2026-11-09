'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import listPlugin from '@fullcalendar/react/list';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import idLocale from '@fullcalendar/react/locales/id';
import { CalendarDays, Clock, RefreshCw } from 'lucide-react';

import { getAvailability } from '@/lib/api-client';
import { FullScreenCalendar } from '@/components/ui/fullscreen-calendar';
import { Button } from '@/components/ui/button';
import { groupAvailabilitySlots } from '@/lib/calendar-slots.mjs';

const calendarPlugins = [classicThemePlugin, dayGridPlugin, timeGridPlugin, listPlugin];

export default function AvailabilityCalendar({ buildingId, buildingSlug, purpose }) {
  const router = useRouter();
  const calendarRef = useRef(null);
  const mountedRef = useRef(false);
  const loadingTimerRef = useRef(null);
  const errorTimerRef = useRef(null);

  const [viewMode, setViewMode] = useState('monthly'); // 'monthly' | 'agenda'
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isCalendarReady, setIsCalendarReady] = useState(false);
  const [modernEvents, setModernEvents] = useState([]);

  useEffect(() => {
    mountedRef.current = true;
    const readyFrame = window.requestAnimationFrame(() => setIsCalendarReady(true));
    return () => {
      window.cancelAnimationFrame(readyFrame);
      mountedRef.current = false;
      if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const handleLoading = useCallback((value) => {
    if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    loadingTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setIsLoading(value);
    }, 0);
  }, []);

  const scheduleError = useCallback((value) => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setHasError(value);
    }, 0);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const updateView = () => {
      setIsMobile(media.matches);
      if (calendarRef.current) {
        calendarRef.current.getApi().changeView(media.matches ? 'listWeek' : 'timeGridWeek');
      }
    };
    updateView();
    media.addEventListener('change', updateView);
    return () => media.removeEventListener('change', updateView);
  }, []);

  const [visibleRange, setVisibleRange] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  const handleRangeChange = useCallback((start, end) => {
    setVisibleRange((current) => (current?.start === start && current?.end === end ? current : { start, end }));
  }, []);

  const rangeKey = `${buildingId}:${visibleRange?.start}:${visibleRange?.end}:${reloadKey}`;
  const availabilityKnown = loadedKey === rangeKey && !hasError;
  const refreshModernData = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    if (!buildingId || !visibleRange) return;
    let cancelled = false;
    async function load() {
      try {
        const response = await getAvailability({
          buildingId,
          startDate: `${visibleRange.start}T00:00:00+07:00`,
          endDate: `${visibleRange.end}T00:00:00+07:00`
        });
        if (!Array.isArray(response.data?.unavailableSlots)) throw new Error('Invalid availability response');
        if (cancelled) return;
        setModernEvents(groupAvailabilitySlots(response.data.unavailableSlots, visibleRange));
        setHasError(false);
        setLoadedKey(rangeKey);
      } catch {
        if (!cancelled) {
          setModernEvents([]);
          setHasError(true);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [buildingId, visibleRange, rangeKey]);

  const loadEvents = useCallback(
    async (fetchInfo) => {
      try {
        const response = await getAvailability({
          buildingId,
          startDate: fetchInfo.start,
          endDate: fetchInfo.end,
        });
        scheduleError(false);
        return (response.data?.unavailableSlots ?? []).map((slot, index) => ({
          id: `${slot.status}-${slot.startsAt}-${index}`,
          title: slot.status === 'BOOKED' ? 'Sudah dipesan' : 'Diblokir / pemeliharaan',
          start: slot.startsAt,
          end: slot.endsAt,
          backgroundColor: slot.status === 'BOOKED' ? '#854D0E' : '#374151',
          borderColor: slot.status === 'BOOKED' ? '#854D0E' : '#374151',
          textColor: '#ffffff',
        }));
      } catch (error) {
        scheduleError(true);
        throw error;
      }
    },
    [buildingId, scheduleError]
  );

  const handleNewEvent = (selectedDate) => {
    if (buildingSlug) {
      const dateParam =
        selectedDate && !isNaN(selectedDate.getTime())
          ? `&date=${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`
          : '';
      router.push(`/pinjam/${buildingSlug}?purpose=${purpose || 'loan'}${dateParam}`);
    } else if (buildingId) {
      const dateParam =
        selectedDate && !isNaN(selectedDate.getTime())
          ? `&date=${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`
          : '';
      router.push(`/pengajuan/baru?buildingId=${encodeURIComponent(buildingId)}&purpose=${purpose || 'loan'}${dateParam}`);
    } else {
      router.push(`/pengajuan/baru`);
    }
  };

  return (
    <section aria-label="Kalender ketersediaan fasilitas" className="w-full max-w-full space-y-4">
      {/* Consolidated Compact Header: View Switcher, Inline Legend, and Refresh Action */}
      <div className="flex flex-col gap-3 rounded-[18px] border border-[#E1E5E1] bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Pilihan tampilan jadwal"
            className="inline-flex rounded-full border border-[#E1E5E1] bg-[#F4F5F2] p-0.5"
          >
            <Button
              aria-pressed={viewMode === 'monthly'}
              type="button"
              variant={viewMode === 'monthly' ? 'ink' : 'ghost'}
              onClick={() => setViewMode('monthly')}
              className="h-8 gap-1.5 px-3 text-xs font-semibold"
            >
              <CalendarDays size={13} aria-hidden="true" />
              <span>Kalender Bulanan</span>
            </Button>
            <Button
              aria-pressed={viewMode === 'agenda'}
              type="button"
              variant={viewMode === 'agenda' ? 'ink' : 'ghost'}
              onClick={() => setViewMode('agenda')}
              className="h-8 gap-1.5 px-3 text-xs font-semibold"
            >
              <Clock size={13} aria-hidden="true" />
              <span>Agenda &amp; Jam</span>
            </Button>
          </div>

          {/* Compact Inline Legend */}
          <div
            className="hidden items-center gap-3 border-l border-[#E1E5E1] pl-3 text-[11px] font-medium text-[#3B4042] lg:flex"
            aria-label="Legenda status ketersediaan"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#166534]" aria-hidden="true" />
              <span>Tersedia</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#854D0E]" aria-hidden="true" />
              <span>Dipesan</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#374151]" aria-hidden="true" />
              <span>Blokir</span>
            </span>
            <span className="text-[10px] text-[#626A6C]">(WIB)</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <div
            className="flex items-center gap-2 text-[11px] font-medium text-[#3B4042] lg:hidden"
            aria-label="Legenda status ketersediaan singkat"
          >
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#166534]" aria-hidden="true" />
              <span>Tersedia</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#854D0E]" aria-hidden="true" />
              <span>Dipesan</span>
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              refreshModernData();
              calendarRef.current?.getApi().refetchEvents();
            }}
            disabled={isLoading}
            className="h-8 gap-1.5 px-2.5 text-xs"
            aria-label="Muat ulang jadwal terkini"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Muat Ulang</span>
          </Button>
        </div>
      </div>

      {/* Error notification */}
      {hasError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#854D0E]/30 bg-[#FEF3C7] p-3.5 text-sm text-[#854D0E]">
          <p>Jadwal gagal dimuat dari server. Silakan muat ulang atau periksa sambungan Anda.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refreshModernData();
              calendarRef.current?.getApi().refetchEvents();
            }}
            disabled={isLoading}
            className="border-[#854D0E]/40 text-[#854D0E] hover:bg-[#FEF3C7]"
          >
            Muat ulang
          </Button>
        </div>
      )}

      {!availabilityKnown && !hasError && (
        <p role="status" className="text-xs text-[#626A6C]">
          Memuat ketersediaan jadwal…
        </p>
      )}

      {/* Calendar Display Area */}
      <div className="w-full max-w-full overflow-hidden rounded-[20px] border border-[#E1E5E1] bg-white p-2 shadow-2xs sm:p-3.5">
        {viewMode === 'monthly' ? (
          <div className="w-full max-w-full">
            <FullScreenCalendar
              onRangeChange={handleRangeChange}
              availabilityKnown={availabilityKnown}
              data={availabilityKnown ? modernEvents : []}
              onNewEvent={handleNewEvent}
              newEventLabel={purpose === 'rental' ? 'Ajukan Penyewaan' : 'Ajukan Peminjaman'}
            />
            {modernEvents.length === 0 && availabilityKnown && !isLoading && !hasError && (
              <div className="mt-2.5 rounded-[14px] border border-dashed border-[#E1E5E1] bg-[#F4F5F2] p-3 text-center text-xs text-[#626A6C]">
                <p className="font-semibold text-[#17191B]">Belum ada slot terpakai pada rentang bulan ini</p>
                <p className="mt-0.5 text-[11px] text-[#626A6C]">
                  Seluruh tanggal pada bulan ini masih terbuka. Pilih tanggal lalu klik{' '}
                  <strong className="text-[#17191B]">{purpose === 'rental' ? '"Ajukan Penyewaan"' : '"Ajukan Peminjaman"'}</strong>.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <FullCalendar
              ref={calendarRef}
              plugins={calendarPlugins}
              initialView={isMobile ? 'listWeek' : 'timeGridWeek'}
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'timeGridWeek,timeGridDay,listWeek',
              }}
              events={isCalendarReady ? loadEvents : []}
              loading={handleLoading}
              timeZone="Asia/Jakarta"
              locale={idLocale}
              firstDay={1}
              contentHeight={isMobile ? 380 : 480}
              slotMinTime="07:00:00"
              slotMaxTime="22:00:00"
              slotDuration="01:00:00"
              allDaySlot={false}
              expandRows={true}
              dayMaxEvents={2}
              displayEventTime
              eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
              noEventsText="Tidak ada waktu terpakai pada rentang ini"
              eventDisplay="block"
            />
          </div>
        )}
      </div>

      <p className="text-xs leading-relaxed text-[#626A6C]">
        Kalender publik hanya menampilkan status ketersediaan slot waktu (WIB). Penguncian jadwal final tetap memerlukan verifikasi dan persetujuan Subbagian Rumah Tangga Polinela.
      </p>
    </section>
  );
}

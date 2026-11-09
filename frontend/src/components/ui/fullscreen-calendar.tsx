"use client"

import * as React from "react"
import {
  add,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  isEqual,
  isSameDay,
  isSameMonth,
  isToday,
  parse,
  startOfToday,
  startOfWeek,
} from "date-fns"
import { id as idLocale } from "date-fns/locale"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusCircleIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

export interface Event {
  id: number | string
  name: string
  time: string
  datetime: string
}

export interface CalendarData {
  day: Date
  events: Event[]
}

export interface FullScreenCalendarProps {
  data: CalendarData[]
  onNewEvent?: (selectedDate?: Date) => void
  onRangeChange?: (start: string, end: string) => void
  availabilityKnown?: boolean
  newEventLabel?: string
}

const colStartClasses = [
  "",
  "col-start-2",
  "col-start-3",
  "col-start-4",
  "col-start-5",
  "col-start-6",
  "col-start-7",
]

const weekDays = [
  { short: "Min", full: "Minggu" },
  { short: "Sen", full: "Senin" },
  { short: "Sel", full: "Selasa" },
  { short: "Rab", full: "Rabu" },
  { short: "Kam", full: "Kamis" },
  { short: "Jum", full: "Jumat" },
  { short: "Sab", full: "Sabtu" },
]

export function FullScreenCalendar({
  data,
  onNewEvent,
  onRangeChange,
  availabilityKnown = true,
  newEventLabel = "Ajukan Peminjaman",
}: FullScreenCalendarProps) {
  const today = startOfToday()
  const [selectedDay, setSelectedDay] = React.useState(today)
  const [currentMonth, setCurrentMonth] = React.useState(
    format(today, "MMM-yyyy", { locale: idLocale }),
  )
  const firstDayCurrentMonth = parse(currentMonth, "MMM-yyyy", new Date(), {
    locale: idLocale,
  })

  const days = eachDayOfInterval({
    start: startOfWeek(firstDayCurrentMonth),
    end: endOfWeek(endOfMonth(firstDayCurrentMonth)),
  })

  const rangeStart = format(days[0], "yyyy-MM-dd")
  const rangeEnd = format(add(days[days.length - 1], { days: 1 }), "yyyy-MM-dd")

  React.useEffect(() => {
    onRangeChange?.(rangeStart, rangeEnd)
  }, [rangeStart, rangeEnd, onRangeChange])

  const selectedEvents = data
    .filter((item) => isSameDay(item.day, selectedDay))
    .flatMap((item) => item.events)

  function previousMonth() {
    const firstDayNextMonth = add(firstDayCurrentMonth, { months: -1 })
    setCurrentMonth(format(firstDayNextMonth, "MMM-yyyy", { locale: idLocale }))
    setSelectedDay(firstDayNextMonth)
  }

  function nextMonth() {
    const firstDayNextMonth = add(firstDayCurrentMonth, { months: 1 })
    setCurrentMonth(format(firstDayNextMonth, "MMM-yyyy", { locale: idLocale }))
    setSelectedDay(firstDayNextMonth)
  }

  function goToToday() {
    setCurrentMonth(format(today, "MMM-yyyy", { locale: idLocale }))
    setSelectedDay(today)
  }

  return (
    <div className="flex w-full max-w-full flex-1 flex-col overflow-hidden">
      {/* Calendar Header */}
      <div className="flex flex-col space-y-3 p-2 sm:p-3 xl:flex-row xl:items-center xl:justify-between xl:space-y-0">
        <div className="flex min-w-0 flex-auto items-center gap-3">
          <div
            aria-hidden="true"
            className="hidden h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[10px] border border-[#E1E5E1] bg-[#F4F5F2] sm:flex"
          >
            <span className="text-[9px] font-bold uppercase leading-none text-[#626A6C]">
              {format(today, "MMM", { locale: idLocale })}
            </span>
            <span className="mt-0.5 text-sm font-extrabold leading-none text-[#17191B]">
              {format(today, "d")}
            </span>
          </div>
          <div className="flex min-w-0 flex-col">
            <h3 className="text-base font-bold capitalize text-[#17191B] sm:text-lg">
              {format(firstDayCurrentMonth, "MMMM yyyy", { locale: idLocale })}
            </h3>
            <p className="truncate text-xs text-[#626A6C]">
              {format(firstDayCurrentMonth, "d MMM yyyy", { locale: idLocale })} –{" "}
              {format(endOfMonth(firstDayCurrentMonth), "d MMM yyyy", {
                locale: idLocale,
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Month Navigation Control Group */}
          <div
            role="group"
            aria-label="Navigasi bulan kalender"
            className="inline-flex w-full -space-x-px rounded-full sm:w-auto"
          >
            <Button
              type="button"
              onClick={previousMonth}
              className="rounded-none shadow-none first:rounded-s-full last:rounded-e-full focus-visible:z-10"
              variant="outline"
              size="icon"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeftIcon size={16} strokeWidth={2} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              onClick={goToToday}
              className="flex-1 rounded-none shadow-none first:rounded-s-full last:rounded-e-full focus-visible:z-10 sm:w-auto sm:flex-none"
              variant="outline"
              aria-label="Lompat ke bulan dan hari ini"
            >
              Hari ini
            </Button>
            <Button
              type="button"
              onClick={nextMonth}
              className="rounded-none shadow-none first:rounded-s-full last:rounded-e-full focus-visible:z-10"
              variant="outline"
              size="icon"
              aria-label="Bulan berikutnya"
            >
              <ChevronRightIcon size={16} strokeWidth={2} aria-hidden="true" />
            </Button>
          </div>

          <Separator orientation="vertical" className="hidden h-6 md:block" />

          <Button
            type="button"
            variant="ink"
            onClick={() => onNewEvent?.(selectedDay)}
            className="w-full gap-2 font-semibold sm:w-auto"
            aria-label={`${newEventLabel} pada ${format(selectedDay, "d MMMM yyyy", { locale: idLocale })}`}
          >
            <PlusCircleIcon size={16} strokeWidth={2} aria-hidden="true" />
            <span>{newEventLabel}</span>
          </Button>
        </div>
      </div>

      {/* Calendar Grid Container */}
      <div className="w-full max-w-full overflow-hidden rounded-[16px]">
        {/* Week Days Header */}
        <div
          aria-label="Hari dalam seminggu"
          className="grid grid-cols-7 border border-[#E1E5E1] bg-[#F4F5F2] text-center text-xs font-semibold leading-6 text-[#17191B]"
        >
          {weekDays.map((d, idx) => (
            <div
              key={d.short}
              className={cn(
                "py-2 text-xs",
                idx < 6 && "border-r border-[#E1E5E1]",
                idx === 0 && "text-[#991B1B]",
                idx === 5 && "text-[#173B32]",
              )}
            >
              <abbr title={d.full} className="no-underline">
                {d.short}
              </abbr>
            </div>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="flex w-full text-xs leading-6">
          {/* Tablet & Desktop Grid (>= 768px) */}
          <div className="hidden w-full border-x border-[#E1E5E1] md:grid md:grid-cols-7">
            {days.map((day, dayIdx) => {
              const dayMatches = data.filter((item) => isSameDay(item.day, day))
              const totalEvents = dayMatches.reduce(
                (sum, curr) => sum + curr.events.length,
                0,
              )
              const isSelected = isEqual(day, selectedDay)
              const inMonth = isSameMonth(day, firstDayCurrentMonth)
              const accessibleDayLabel = `${format(day, "EEEE, d MMMM yyyy", { locale: idLocale })}, ${
                totalEvents > 0
                  ? `${totalEvents} slot tidak tersedia`
                  : availabilityKnown
                  ? "tersedia, tidak ada jadwal tercatat"
                  : "ketersediaan sedang dimuat"
              }`

              return (
                <div
                  key={dayIdx}
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    dayIdx === 0 && colStartClasses[getDay(day)],
                    !inMonth && "bg-[#F4F5F2]/80 text-[#626A6C]",
                    isSelected && "bg-[#E8F2EE]/60 ring-2 ring-inset ring-[#17191B]",
                    "relative flex min-h-[4.25rem] min-w-0 flex-col border-b border-r border-[#E1E5E1] p-1 transition-colors hover:bg-[#F4F5F2]",
                  )}
                >
                  <header className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedDay(day)
                      }}
                      aria-label={accessibleDayLabel}
                      aria-pressed={isSelected}
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold transition-colors",
                        isSelected && "bg-[#17191B] font-bold text-white",
                        !isSelected && isToday(day) && "border border-[#245C4D] bg-[#E8F2EE] font-bold text-[#173B32]",
                        !isSelected && !isToday(day) && inMonth && "text-[#17191B] hover:bg-[#F4F5F2]",
                        !isSelected && !isToday(day) && !inMonth && "text-[#626A6C] hover:bg-[#F4F5F2]",
                      )}
                    >
                      <time dateTime={format(day, "yyyy-MM-dd")}>
                        {format(day, "d")}
                      </time>
                    </button>
                    {availabilityKnown && totalEvents === 0 && inMonth && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#166534]/60 mr-1"
                        title="Tersedia"
                        aria-hidden="true"
                      />
                    )}
                  </header>

                  <div className="mt-0.5 flex-1 space-y-0.5">
                    {dayMatches.map((dItem) => (
                      <div key={dItem.day.toString()} className="space-y-0.5">
                        {dItem.events.slice(0, 2).map((event) => {
                          const isBlocked = event.name.toLowerCase().includes("blokir")
                          return (
                            <div
                              key={event.id}
                              title={`${event.name} (${event.time} WIB)`}
                              className={cn(
                                "flex items-center gap-1 truncate rounded-[5px] border px-1.5 py-0.5 text-[10px] leading-tight font-medium",
                                isBlocked
                                  ? "border-[#374151]/20 bg-[#E5E7EB] text-[#374151]"
                                  : "border-[#854D0E]/20 bg-[#FEF3C7] text-[#854D0E]"
                              )}
                            >
                              <span className="font-mono text-[9px] shrink-0 font-semibold">{event.time}</span>
                              <span className="truncate">{event.name}</span>
                            </div>
                          )
                        })}
                        {dItem.events.length > 2 && (
                          <div className="px-1 text-[9px] font-semibold text-[#854D0E]">
                            +{dItem.events.length - 2} lagi
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Mobile Grid (< 768px): Touch-friendly >=44px cells, zero overflow on 375px */}
          <div className="isolate grid w-full grid-cols-7 border-x border-[#E1E5E1] md:hidden">
            {days.map((day, dayIdx) => {
              const dayMatches = data.filter((item) => isSameDay(item.day, day))
              const totalEvents = dayMatches.reduce(
                (sum, curr) => sum + curr.events.length,
                0,
              )
              const isSelected = isEqual(day, selectedDay)
              const inMonth = isSameMonth(day, firstDayCurrentMonth)
              const accessibleDayLabel = `${format(day, "EEEE, d MMMM yyyy", { locale: idLocale })}, ${
                totalEvents > 0
                  ? `${totalEvents} slot tidak tersedia`
                  : availabilityKnown
                  ? "tersedia, tidak ada jadwal tercatat"
                  : "ketersediaan sedang dimuat"
              }`

              return (
                <button
                  onClick={() => setSelectedDay(day)}
                  key={dayIdx}
                  type="button"
                  aria-label={accessibleDayLabel}
                  aria-pressed={isSelected}
                  className={cn(
                    !inMonth && "bg-[#F4F5F2] text-[#626A6C]",
                    inMonth && "bg-white text-[#17191B]",
                    isSelected && "bg-[#E8F2EE] font-bold text-[#17191B] ring-2 ring-inset ring-[#17191B]",
                    "flex min-h-12 min-w-0 flex-col items-center justify-between border-b border-r border-[#E1E5E1] px-0.5 py-1.5 hover:bg-[#F4F5F2] focus:z-10",
                  )}
                >
                  <time
                    dateTime={format(day, "yyyy-MM-dd")}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-xs",
                      isSelected && "bg-[#17191B] font-bold text-white",
                      !isSelected && isToday(day) && "border border-[#245C4D] font-bold text-[#245C4D]",
                    )}
                  >
                    {format(day, "d")}
                  </time>
                  {totalEvents > 0 ? (
                    <div className="mt-1 flex w-full justify-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#854D0E]" />
                      {totalEvents > 1 && (
                        <span className="h-2 w-2 rounded-full bg-[#374151]" />
                      )}
                    </div>
                  ) : availabilityKnown && inMonth ? (
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#166534]/50" />
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Selected Day Details Panel */}
      <section
        aria-label="Jadwal tanggal terpilih"
        aria-live="polite"
        className="mt-3 rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4 text-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold capitalize text-[#17191B]">
            {format(selectedDay, "EEEE, d MMMM yyyy", { locale: idLocale })}
          </h4>
          <span className="text-xs font-medium text-[#626A6C]">Waktu Indonesia Barat (WIB)</span>
        </div>

        {!availabilityKnown ? (
          <p className="mt-2 text-[#626A6C]">
            Ketersediaan sedang dimuat. Silakan tunggu atau muat ulang jadwal.
          </p>
        ) : selectedEvents.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {selectedEvents.map((event) => {
              const isBlocked = event.name.toLowerCase().includes("blokir")
              return (
                <li
                  key={event.id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5 text-sm font-medium",
                    isBlocked
                      ? "border-[#374151]/20 bg-[#E5E7EB] text-[#374151]"
                      : "border-[#854D0E]/20 bg-[#FEF3C7] text-[#854D0E]"
                  )}
                >
                  <span className="font-semibold">{event.name}</span>
                  <span className="font-mono text-xs font-bold">{event.time} WIB</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-2 font-medium text-[#166534]">
            Tersedia — Tidak ada jadwal terkonfirmasi atau blokir pemeliharaan pada tanggal ini.
          </p>
        )}
      </section>
    </div>
  )
}

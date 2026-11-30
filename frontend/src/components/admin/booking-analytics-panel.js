'use client';

import { useId, useMemo, useState } from 'react';
import useSWR from 'swr';
import {
  BarChart3,
  Building2,
  CalendarRange,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Users
} from 'lucide-react';
import {
  downloadAdminBookingRecap,
  getAdminBookingAnalytics
} from '@/lib/api-client';
import { formatErrorMessage } from '@/lib/error-utils';
import { useMediaQuery } from '@/hooks/use-media-query';

const formatNumber = (value) =>
  value == null ? '—' : new Intl.NumberFormat('id-ID').format(value);

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Perminggu', chartTitle: 'Tren Peminjaman Perminggu' },
  { value: 'month', label: 'Perbulan', chartTitle: 'Tren Peminjaman Perbulan' },
  { value: 'year', label: 'Pertahun', chartTitle: 'Tren Peminjaman Pertahun' }
];

const controlClass =
  'h-9 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none';

function computeNicePeak(maxVal) {
  if (!Number.isFinite(maxVal) || maxVal <= 4) return 4;
  if (maxVal <= 10) return Math.ceil(maxVal / 2) * 2;
  const step = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const normalized = maxVal / step;
  if (normalized <= 2) return 2 * step;
  if (normalized <= 5) return 5 * step;
  return 10 * step;
}

function BookingTrendChart({ series = [], period = 'week', buildingLabel = 'Seluruh Gedung' }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const isMobile = useMediaQuery('(max-width: 640px)');

  const maxCount = Math.max(0, ...series.map((item) => item.count || 0));
  const peak = computeNicePeak(maxCount);

  const width = isMobile ? 360 : 680;
  const height = 215;
  const left = 36;
  const right = 16;
  const top = 24;
  const bottom = 36;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const count = Math.max(1, series.length);
  const slotWidth = plotWidth / count;
  const barWidth = Math.min(44, Math.max(12, slotWidth * 0.56));

  const getCenterX = (index) => left + slotWidth * index + slotWidth / 2;
  const getY = (value) => top + plotHeight - (Math.max(0, value) / peak) * plotHeight;

  const defaultHighlightIndex = useMemo(() => {
    let bestIdx = -1;
    let bestVal = 0;
    series.forEach((item, idx) => {
      if ((item.count || 0) >= bestVal && (item.count || 0) > 0) {
        bestVal = item.count;
        bestIdx = idx;
      }
    });
    return bestIdx >= 0 ? bestIdx : series.length - 1;
  }, [series]);

  const highlightedIndex =
    activeIndex != null && activeIndex >= 0 && activeIndex < series.length
      ? activeIndex
      : defaultHighlightIndex;
  const highlightedPoint =
    highlightedIndex >= 0 && highlightedIndex < series.length ? series[highlightedIndex] : null;

  const periodMeta = PERIOD_OPTIONS.find((item) => item.value === period) || PERIOD_OPTIONS[0];

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="font-bold text-[#17191B]">{periodMeta.chartTitle}</h3>
          <span className="rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#173B32]">
            {buildingLabel}
          </span>
        </div>

        {highlightedPoint && (
          <span className="text-[11px] font-semibold text-[#245C4D]">
            {highlightedPoint.fullLabel}:{' '}
            <strong className="font-extrabold text-[#17191B]">
              {formatNumber(highlightedPoint.count)} peminjaman
            </strong>{' '}
            ({formatNumber(highlightedPoint.uniqueRequesters)} peminjam)
          </span>
        )}
      </div>

      <div className="mt-2 rounded-xl border border-[#E1E5E1] bg-[#FCFDFC] p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto min-h-[175px] w-full select-none"
          role="group"
          aria-label={`Diagram peminjaman ${periodMeta.label.toLowerCase()} untuk ${buildingLabel}`}
        >
          {/* Horizontal Y-Axis Gridlines */}
          {[0, 0.5, 1].map((fraction) => {
            const tickValue = Math.round(peak * fraction);
            const yPos = getY(tickValue);
            return (
              <g key={fraction} aria-hidden="true">
                <line
                  x1={left}
                  x2={width - right}
                  y1={yPos}
                  y2={yPos}
                  stroke="#E1E5E1"
                  strokeDasharray={fraction === 0 ? undefined : '3 4'}
                />
                <text
                  x={left - 8}
                  y={yPos + 3.5}
                  textAnchor="end"
                  fill="#626A6C"
                  fontSize="10"
                  fontWeight="600"
                >
                  {formatNumber(tickValue)}
                </text>
              </g>
            );
          })}

          {/* Bars & X-Axis Labels */}
          {series.map((point, index) => {
            const centerX = getCenterX(index);
            const barX = centerX - barWidth / 2;
            const value = point.count || 0;
            const rawBarHeight = (value / peak) * plotHeight;
            const barHeight = value > 0 ? Math.max(6, rawBarHeight) : 3;
            const barY = top + plotHeight - barHeight;
            const isHighlighted = highlightedIndex === index;

            const showXLabel =
              !isMobile ||
              series.length <= 8 ||
              index % 2 === 0 ||
              index === series.length - 1 ||
              value > 0;

            return (
              <g key={point.key}>
                {/* Hover Column Background */}
                {isHighlighted && (
                  <rect
                    x={left + slotWidth * index + 2}
                    y={top - 6}
                    width={Math.max(4, slotWidth - 4)}
                    height={plotHeight + 6}
                    rx="6"
                    fill="#E8F2EE"
                    fillOpacity="0.55"
                    aria-hidden="true"
                  />
                )}

                {/* Bar Rect */}
                <rect
                  x={barX}
                  y={barY}
                  width={barWidth}
                  height={barHeight}
                  rx={value > 0 ? 5 : 1.5}
                  fill={
                    value === 0
                      ? '#D9DFD9'
                      : isHighlighted
                        ? '#173B32'
                        : '#245C4D'
                  }
                  aria-hidden="true"
                />

                {/* Value Label on Top of Bar */}
                {(value > 0 || isHighlighted) && (
                  <text
                    x={centerX}
                    y={Math.max(12, barY - 6)}
                    textAnchor="middle"
                    fill={isHighlighted ? '#17191B' : '#245C4D'}
                    fontSize="10"
                    fontWeight="700"
                    aria-hidden="true"
                  >
                    {formatNumber(value)}
                  </text>
                )}

                {/* X-Axis Bucket Label */}
                {showXLabel && (
                  <text
                    x={centerX}
                    y={height - 10}
                    textAnchor="middle"
                    fill={isHighlighted ? '#17191B' : '#626A6C'}
                    fontSize={series.length > 8 && isMobile ? '8.5' : '9.5'}
                    fontWeight={isHighlighted || value > 0 ? '700' : '500'}
                    aria-hidden="true"
                  >
                    {point.shortLabel}
                  </text>
                )}

                {/* Interactive Hit Target */}
                <rect
                  x={left + slotWidth * index}
                  y={top - 10}
                  width={slotWidth}
                  height={plotHeight + 30}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${point.fullLabel}: ${formatNumber(value)} peminjaman oleh ${formatNumber(point.uniqueRequesters)} peminjam`}
                  className="cursor-pointer outline-none"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex(null)}
                  onClick={() => setActiveIndex(index)}
                />
              </g>
            );
          })}
        </svg>

        {/* Legend & Info Footer */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8ECE8] pt-2 text-[11px] text-[#626A6C]">
          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#245C4D]" />
              <span>Jumlah Peminjaman ({periodMeta.label})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#173B32]" />
              <span>Periode Terpilih / Tertinggi</span>
            </span>
          </div>
          <span>Zona waktu WIB (Asia/Jakarta)</span>
        </div>
      </div>
    </div>
  );
}

export default function BookingAnalyticsPanel() {
  const id = useId();
  const [period, setPeriod] = useState('week');
  const [buildingId, setBuildingId] = useState('ALL');
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');

  async function handleExport(format) {
    setExporting(format);
    setExportError('');
    try {
      const { blob, filename } = await downloadAdminBookingRecap({
        format,
        period,
        buildingId
      });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 15_000);
    } catch (err) {
      setExportError(
        formatErrorMessage(err, `Gagal mengunduh rekap ${format.toUpperCase()}.`)
      );
    } finally {
      setExporting('');
    }
  }

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ['admin-booking-analytics', period, buildingId],
    () => getAdminBookingAnalytics({ period, buildingId }),
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
      shouldRetryOnError: false
    }
  );

  const report = data?.data;
  const buildings = useMemo(() => report?.buildings || [], [report?.buildings]);
  const byBuilding = useMemo(() => report?.byBuilding || [], [report?.byBuilding]);
  const series = report?.series || [];
  const totals = report?.totals || {
    totalBookings: 0,
    internalCount: 0,
    rentalCount: 0,
    uniqueRequesters: 0,
    confirmedCount: 0,
    pendingCount: 0
  };

  const selectedBuildingName = useMemo(() => {
    if (!buildingId || buildingId === 'ALL') return 'Seluruh Gedung';
    return (
      report?.selectedBuilding?.name ||
      buildings.find((b) => b.id === buildingId)?.name ||
      'Gedung Terpilih'
    );
  }, [buildingId, report?.selectedBuilding, buildings]);

  const maxBuildingCount = useMemo(
    () => Math.max(1, ...byBuilding.map((item) => item.count || 0)),
    [byBuilding]
  );

  const visibleBuildingsForChart = useMemo(() => {
    const loanOrActive = byBuilding.filter(
      (b) => b.count > 0 || b.internalLoanEnabled || b.buildingId === buildingId
    );
    return loanOrActive.length > 0 ? loanOrActive : byBuilding.slice(0, 6);
  }, [byBuilding, buildingId]);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5"
    >
      {/* Top Header & Dropdown Filters */}
      <div className="flex flex-col gap-3 border-b border-[#E8ECE8] pb-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
              <BarChart3 size={15} aria-hidden="true" />
            </span>
            <h2 id={`${id}-title`} className="text-sm font-bold text-[#17191B] sm:text-base">
              Diagram Statistik Peminjaman Gedung
            </h2>
            {report?.periodLabel && (
              <span className="rounded-md border border-[#E1E5E1] bg-[#F4F5F2] px-2 py-0.5 text-[11px] font-semibold text-[#505759]">
                {report.periodLabel}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#626A6C]">
            Pantau jumlah pengajuan peminjaman berdasarkan periode waktu (perminggu, perbulan, pertahun) untuk tiap gedung maupun seluruh gedung.
          </p>
        </div>

        {/* Dropdown Controls: Gedung + Periode + Muat Ulang */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={`${id}-building`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#505759]"
            >
              <Building2 size={13} className="text-[#245C4D]" aria-hidden="true" />
              <span>Gedung:</span>
            </label>
            <select
              id={`${id}-building`}
              aria-label="Pilih gedung"
              value={buildingId}
              onChange={(event) => setBuildingId(event.target.value)}
              className={`${controlClass} max-w-[220px]`}
            >
              <option value="ALL">Seluruh Gedung</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor={`${id}-period`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#505759]"
            >
              <CalendarRange size={13} className="text-[#245C4D]" aria-hidden="true" />
              <span>Periode:</span>
            </label>
            <select
              id={`${id}-period`}
              aria-label="Periode peminjaman"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className={controlClass}
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={Boolean(exporting)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B42318] disabled:opacity-50"
            title="Unduh rekap PDF untuk filter terpilih"
          >
            <FileText size={12} aria-hidden="true" />
            <span>{exporting === 'pdf' ? 'PDF…' : 'PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            disabled={Boolean(exporting)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#245C4D] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#173B32] disabled:opacity-50"
            title="Unduh rekap Excel (.xlsx) untuk filter terpilih"
          >
            <FileSpreadsheet size={12} aria-hidden="true" />
            <span>{exporting === 'xlsx' ? 'Excel…' : 'Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            className={`${controlClass} inline-flex items-center gap-1.5 hover:bg-[#F4F5F2] disabled:opacity-50`}
          >
            <RefreshCw
              size={12}
              className={isValidating ? 'motion-safe:animate-spin' : ''}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#F2C9C4] bg-[#FDECEB] px-3.5 py-2 text-xs font-medium text-[#B42318]"
        >
          <span>{exportError}</span>
          <button
            type="button"
            onClick={() => setExportError('')}
            className="font-bold underline"
          >
            Tutup
          </button>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2C9C4] bg-[#FDECEB] p-3.5 text-xs text-[#B42318]"
        >
          <span>Data diagram peminjaman belum dapat dimuat.</span>
          <button
            type="button"
            onClick={() => mutate()}
            className="rounded-lg bg-[#17191B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
          >
            Coba Lagi
          </button>
        </div>
      ) : isLoading && !report ? (
        <div className="py-8 text-center text-xs text-[#626A6C]" role="status">
          Memuat diagram statistik peminjaman gedung…
        </div>
      ) : (
        <>
          {/* Summary Metric Cards for Selected Period & Building */}
          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#505759]">
                <span>Total Melakukan Peminjaman</span>
                <FileSpreadsheet size={14} className="text-[#245C4D]" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-extrabold tracking-tight text-[#17191B] tabular-nums">
                  {formatNumber(totals.totalBookings)}
                </p>
                <span className="text-[11px] font-semibold text-[#245C4D]">
                  {selectedBuildingName}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#626A6C]">
                {formatNumber(totals.internalCount)} peminjaman internal
                {totals.rentalCount > 0 ? ` · ${formatNumber(totals.rentalCount)} penyewaan` : ''}
              </p>
            </div>

            <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#505759]">
                <span>Jumlah Peminjam (Akun)</span>
                <Users size={14} className="text-[#245C4D]" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-extrabold tracking-tight text-[#17191B] tabular-nums">
                  {formatNumber(totals.uniqueRequesters)}
                </p>
                <span className="text-[11px] font-semibold text-[#626A6C]">Pemohon Unik</span>
              </div>
              <p className="mt-1 text-[11px] text-[#626A6C]">
                Mahasiswa: {formatNumber(totals.byCategory?.MAHASISWA ?? 0)} · Dosen/Pegawai:{' '}
                {formatNumber(totals.byCategory?.DOSEN_PEGAWAI ?? 0)}
                {(totals.byCategory?.UMUM ?? 0) > 0
                  ? ` · Umum: ${formatNumber(totals.byCategory.UMUM)}`
                  : ''}
              </p>
            </div>

            <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#505759]">
                <span>Disetujui &amp; Selesai</span>
                <CheckCircle2 size={14} className="text-[#245C4D]" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-extrabold tracking-tight text-[#17191B] tabular-nums">
                  {formatNumber(totals.confirmedCount)}
                </p>
                <span className="text-[11px] font-semibold text-[#626A6C]">
                  {formatNumber(totals.pendingCount)} dalam antrean
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#626A6C]">
                Status terkonfirmasi atau telah selesai digunakan
              </p>
            </div>
          </div>

          {/* 12-Col Grid: Time-Series Diagram (7 cols) + Per-Building Diagram (5 cols) */}
          <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <BookingTrendChart
                key={`${period}-${buildingId}`}
                series={series}
                period={period}
                buildingLabel={selectedBuildingName}
              />
            </div>

            <div className="min-w-0 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#17191B]">
                  Diagram Peminjaman Tiap Gedung
                </h3>
                {buildingId !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setBuildingId('ALL')}
                    className="text-[11px] font-bold text-[#245C4D] hover:underline"
                  >
                    Tampilkan Seluruh Gedung
                  </button>
                )}
              </div>

              <div className="mt-2 rounded-xl border border-[#E1E5E1] bg-[#FCFDFC] p-3">
                {visibleBuildingsForChart.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#626A6C]">
                    Belum ada data gedung untuk ditampilkan.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {visibleBuildingsForChart.map((item) => {
                      const isSelected = buildingId === item.buildingId;
                      const barPercent =
                        item.count > 0
                          ? Math.max(8, Math.round((item.count / maxBuildingCount) * 100))
                          : 0;

                      return (
                        <button
                          key={item.buildingId}
                          type="button"
                          onClick={() =>
                            setBuildingId(isSelected ? 'ALL' : item.buildingId)
                          }
                          className={`group block w-full rounded-lg border p-2 text-left transition-colors ${
                            isSelected
                              ? 'border-[#245C4D] bg-[#E8F2EE]/70'
                              : 'border-transparent bg-white hover:border-[#D9DFD9] hover:bg-[#F8F9F7]'
                          }`}
                          aria-pressed={isSelected}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-bold text-[#17191B]">
                              {item.name}
                            </span>
                            <span className="shrink-0 font-bold text-[#17191B] tabular-nums">
                              {formatNumber(item.count)}{' '}
                              <span className="font-normal text-[#626A6C]">
                                ({formatNumber(item.percentage)}%)
                              </span>
                            </span>
                          </div>

                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E8ECE8]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isSelected ? 'bg-[#173B32]' : 'bg-[#245C4D]'
                              }`}
                              style={{ width: `${barPercent}%` }}
                            />
                          </div>

                          <div className="mt-1 flex items-center justify-between text-[10px] text-[#626A6C]">
                            <span>{formatNumber(item.uniqueRequesters)} peminjam</span>
                            <span className="font-semibold text-[#245C4D] group-hover:underline">
                              {isSelected ? 'Gedung aktif (klik untuk semua)' : 'Lihat diagram gedung'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

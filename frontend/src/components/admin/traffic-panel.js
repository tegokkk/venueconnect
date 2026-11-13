'use client';

import { useId, useState } from 'react';
import useSWR from 'swr';
import { BarChart3, Eye, Users, MousePointer2, RefreshCw } from 'lucide-react';
import { getAdminTraffic } from '@/lib/api-client';
import { useMediaQuery } from '@/hooks/use-media-query';

const number = (value) => (value == null ? '—' : new Intl.NumberFormat('id-ID').format(value));
const shortDate = (value, timeZone) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone }).format(new Date(value));
const controlClass =
  'h-9 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-medium text-[#17191B] focus:border-[#245C4D] focus:outline-none';

function pointLabel(point, report) {
  return report.range.granularity === 'hour' ? point.label.slice(11, 16) : shortDate(point.start, report.range.timeZone);
}

function TrafficChart({ report }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const isMobile = useMediaQuery('(max-width: 640px)');
  const points = report.trend;
  const peak = Math.max(2, ...points.map((point) => point.pageviews || 0));
  const width = isMobile ? 340 : 720;
  const height = 180;
  const left = 38;
  const right = 16;
  const top = 14;
  const bottom = 26;
  const x = (index) =>
    left +
    (points.length === 1
      ? (width - left - right) / 2
      : (index / (points.length - 1)) * (width - left - right));
  const y = (value) => height - bottom - (value / peak) * (height - top - bottom);
  const active = activeIndex == null ? null : points[activeIndex];
  const line = points
    .map((point, index) => {
      if (point.pageviews == null) return '';
      const command = index > 0 && points[index - 1].pageviews != null ? 'L' : 'M';
      return `${command}${x(index)},${y(point.pageviews)}`;
    })
    .join(' ');
  const labelIndices = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])].filter(
    (index) => index >= 0
  );

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h3 className="font-bold text-[#17191B]">
          Tren Kunjungan ({report.range.granularity === 'hour' ? 'Per Jam' : 'Harian'})
        </h3>
        {active && (
          <span className="text-[11px] font-medium text-[#245C4D]">
            {pointLabel(active, report)}: {number(active.pageviews)} tampilan · {number(active.sessions)} sesi
          </span>
        )}
      </div>
      <div className="mt-2 rounded-xl border border-[#E1E5E1] bg-[#FCFDFC] p-2.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto min-h-[140px] w-full"
          role="group"
          aria-label="Grafik tampilan halaman"
        >
          {[0, 0.5, 1].map((fraction) => (
            <g key={fraction} aria-hidden="true">
              <line
                x1={left}
                x2={width - right}
                y1={y(peak * fraction)}
                y2={y(peak * fraction)}
                stroke="#E1E5E1"
                strokeDasharray="3 4"
              />
              <text
                x={left - 8}
                y={y(peak * fraction) + 4}
                textAnchor="end"
                fill="#626A6C"
                fontSize="10"
              >
                {number(Math.ceil(peak * fraction))}
              </text>
            </g>
          ))}
          <path d={line} fill="none" stroke="#245C4D" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true" />
          {points.map((point, index) =>
            point.pageviews == null ? null : (
              <g key={point.label}>
                <circle
                  cx={x(index)}
                  cy={y(point.pageviews)}
                  r={activeIndex === index ? 4.5 : 2.8}
                  fill="#245C4D"
                  aria-hidden="true"
                />
                <circle
                  cx={x(index)}
                  cy={y(point.pageviews)}
                  r="10"
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${pointLabel(point, report)}: ${number(point.pageviews)} tampilan halaman`}
                  className="outline-none"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex(null)}
                  onClick={() => setActiveIndex(index)}
                />
              </g>
            )
          )}
          {labelIndices.map((index) => (
            <text
              key={index}
              x={x(index)}
              y={height - 6}
              textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
              fill="#626A6C"
              fontSize="10"
              aria-hidden="true"
            >
              {pointLabel(points[index], report)}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function TrafficPanel() {
  const id = useId();
  const [query, setQuery] = useState({ period: '7d' });
  const [selection, setSelection] = useState('7d');
  const [dates, setDates] = useState({ startDate: '', endDate: '' });
  const [validation, setValidation] = useState('');
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ['admin-website-traffic', query],
    () => getAdminTraffic(query),
    { revalidateOnFocus: false, refreshInterval: 0, shouldRetryOnError: false }
  );
  const report = data?.data;
  const metrics = [
    { key: 'pageviews', label: 'Tampilan Halaman', icon: Eye },
    { key: 'sessions', label: 'Sesi Kunjungan', icon: MousePointer2 },
    { key: 'visitors', label: 'Pengunjung Unik', icon: Users }
  ];

  function applyCustom(event) {
    event.preventDefault();
    const duration = (Date.parse(dates.endDate) - Date.parse(dates.startDate)) / 86_400_000 + 1;
    if (!dates.startDate || !dates.endDate || !Number.isFinite(duration) || duration < 1 || duration > 90) {
      setValidation('Pilih rentang tanggal yang valid (maksimal 90 hari).');
      return;
    }
    setValidation('');
    setQuery({ period: 'custom', ...dates });
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8ECE8] pb-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
            <BarChart3 size={15} aria-hidden="true" />
          </span>
          <h2 id={`${id}-title`} className="text-sm font-bold text-[#17191B]">
            Trafik Halaman Publik
          </h2>
          {report && (
            <span className="text-[11px] text-[#626A6C]">
              ({shortDate(`${report.range.startDate}T12:00:00Z`, 'UTC')} –{' '}
              {shortDate(`${report.range.endDate}T12:00:00Z`, 'UTC')})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            id={`${id}-period`}
            aria-label="Periode trafik"
            value={selection}
            className={controlClass}
            onChange={(event) => {
              const period = event.target.value;
              setSelection(period);
              setValidation('');
              if (period !== 'custom') setQuery({ period });
              else if (report) setDates({ startDate: report.range.startDate, endDate: report.range.endDate });
            }}
          >
            <option value="today">Hari Ini</option>
            <option value="7d">7 Hari Terakhir</option>
            <option value="30d">30 Hari Terakhir</option>
            <option value="custom">Rentang Tanggal</option>
          </select>
          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            className={`${controlClass} inline-flex items-center gap-1.5 hover:bg-[#F4F5F2] disabled:opacity-50`}
          >
            <RefreshCw size={12} className={isValidating ? 'motion-safe:animate-spin' : ''} aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {selection === 'custom' && (
        <form onSubmit={applyCustom} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            id={`${id}-start`}
            type="date"
            aria-label="Dari tanggal"
            required
            max={report?.range.today}
            value={dates.startDate}
            onChange={(e) => setDates({ ...dates, startDate: e.target.value })}
            className={controlClass}
          />
          <span className="text-xs text-[#626A6C]">s/d</span>
          <input
            id={`${id}-end`}
            type="date"
            aria-label="Sampai tanggal"
            required
            min={dates.startDate || undefined}
            max={report?.range.today}
            value={dates.endDate}
            onChange={(e) => setDates({ ...dates, endDate: e.target.value })}
            className={controlClass}
          />
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#17191B] px-3.5 text-xs font-semibold text-white hover:bg-[#245C4D]"
          >
            Terapkan
          </button>
          {validation && <p role="alert" className="w-full text-xs text-[#B42318]">{validation}</p>}
        </form>
      )}

      {error ? (
        <div role="alert" className="mt-3 rounded-xl border border-[#F2C9C4] bg-[#FDECEB] p-3.5 text-xs text-[#B42318]">
          <span>Data trafik belum dapat dimuat.</span>
        </div>
      ) : isLoading || !report ? (
        <div className="py-6 text-center text-xs text-[#626A6C]" role="status">
          Memuat trafik website…
        </div>
      ) : (
        <>
          <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
            {metrics.map(({ key, label, icon: Icon }) => (
              <div key={key} className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#505759]">
                  <span>{label}</span>
                  <Icon size={14} className="text-[#245C4D]" aria-hidden="true" />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="text-2xl font-extrabold tracking-tight text-[#17191B] tabular-nums">
                    {number(report.current?.[key])}
                  </p>
                  {report.comparisonAvailable && report.changes[key] != null && (
                    <span className="text-[11px] font-semibold text-[#626A6C]">
                      {report.changes[key] > 0 ? '+' : ''}
                      {number(report.changes[key])}%
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {report.current && (
            <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <TrafficChart key={`${report.range.start}-${report.range.end}`} report={report} />
              </div>
              <div className="min-w-0 lg:col-span-5">
                <h3 className="text-xs font-bold text-[#17191B]">Halaman Terpopuler</h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-[#E1E5E1]">
                  <table className="w-full min-w-[280px] text-left text-xs">
                    <thead className="bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                      <tr>
                        <th scope="col" className="min-w-[140px] px-3 py-2">Halaman</th>
                        <th scope="col" className="px-3 py-2 text-right whitespace-nowrap">Kunjungan</th>
                        <th scope="col" className="px-3 py-2 text-right whitespace-nowrap">Porsi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E5E1]">
                      {report.pages.length ? (
                        report.pages.slice(0, 5).map((page) => (
                          <tr key={page.path}>
                            <th scope="row" className="min-w-[140px] px-3 py-2 font-semibold text-[#17191B]">
                              <span className="block truncate">{page.name}</span>
                              <span className="block truncate text-[10px] font-normal text-[#626A6C]">
                                {page.path}
                              </span>
                            </th>
                            <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{number(page.pageviews)}</td>
                            <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{number(page.percentage)}%</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-[#626A6C]">
                            Belum ada kunjungan tercatat.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

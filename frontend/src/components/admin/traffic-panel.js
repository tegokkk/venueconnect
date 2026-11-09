'use client';

import { useId, useState } from 'react';
import useSWR from 'swr';
import { BarChart3, Eye, Users, MousePointer2, RefreshCw, Info } from 'lucide-react';
import { getAdminTraffic } from '@/lib/api-client';
import { useMediaQuery } from '@/hooks/use-media-query';

const number = (value) => value == null ? '—' : new Intl.NumberFormat('id-ID').format(value);
const shortDate = (value, timeZone) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone }).format(new Date(value));
const dateTime = (value, timeZone) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(value));
const controlClass = 'min-h-10 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs text-[#17191B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245C4D]';

function pointLabel(point, report) {
  return report.range.granularity === 'hour' ? point.label.slice(11, 16) : shortDate(point.start, report.range.timeZone);
}

function TrafficChart({ report }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const isMobile = useMediaQuery('(max-width: 640px)');
  const points = report.trend;
  const peak = Math.max(2, ...points.map((point) => point.pageviews || 0));
  const width = isMobile ? 340 : 720;
  const height = 200;
  const left = 42;
  const right = 16;
  const top = 16;
  const bottom = 30;
  const x = (index) => left + (points.length === 1 ? (width - left - right) / 2 : index / (points.length - 1) * (width - left - right));
  const y = (value) => height - bottom - value / peak * (height - top - bottom);
  const active = activeIndex == null ? null : points[activeIndex];
  const line = points.map((point, index) => {
    if (point.pageviews == null) return '';
    const command = index > 0 && points[index - 1].pageviews != null ? 'L' : 'M';
    return `${command}${x(index)},${y(point.pageviews)}`;
  }).join(' ');
  const labelIndices = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])].filter((index) => index >= 0);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h3 className="font-semibold text-[#17191B]">Tren kunjungan {report.range.granularity === 'hour' ? 'per jam' : 'harian'}</h3>
        <span className="inline-flex items-center gap-1.5 text-[#626A6C]"><span className="h-0.5 w-4 bg-[#245C4D]" aria-hidden="true" />Tampilan halaman</span>
      </div>
      <div className="mt-2 rounded-xl border border-[#E1E5E1] bg-[#FCFDFC] p-2 sm:p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto min-h-[150px] w-full" role="group" aria-label="Grafik tampilan halaman. Fokuskan titik untuk melihat nilai; tabel lengkap tersedia di bawah.">
          {[0, 0.5, 1].map((fraction) => (
            <g key={fraction} aria-hidden="true">
              <line x1={left} x2={width - right} y1={y(peak * fraction)} y2={y(peak * fraction)} stroke="#E1E5E1" strokeDasharray="3 4" />
              <text x={left - 9} y={y(peak * fraction) + 4} textAnchor="end" fill="#626A6C" fontSize="11">{number(Math.ceil(peak * fraction))}</text>
            </g>
          ))}
          <path d={line} fill="none" stroke="#245C4D" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true" />
          {points.map((point, index) => point.pageviews == null ? null : (
            <g key={point.label}>
              <circle cx={x(index)} cy={y(point.pageviews)} r={activeIndex === index ? 5 : 3} fill="#245C4D" aria-hidden="true" />
              <circle cx={x(index)} cy={y(point.pageviews)} r="10" fill="transparent" tabIndex={0} role="img"
                aria-label={`${pointLabel(point, report)}: ${number(point.pageviews)} tampilan halaman${point.coverage === 'partial' ? ', data sebagian' : ''}`}
                className="outline-none focus:stroke-[#245C4D] focus:stroke-2"
                onMouseEnter={() => setActiveIndex(index)} onMouseLeave={() => setActiveIndex(null)}
                onFocus={() => setActiveIndex(index)} onBlur={() => setActiveIndex(null)} onClick={() => setActiveIndex(index)}>
                <title>{pointLabel(point, report)}: {number(point.pageviews)} tampilan halaman</title>
              </circle>
            </g>
          ))}
          {labelIndices.map((index) => <text key={index} x={x(index)} y={height - 7} textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'} fill="#626A6C" fontSize="11" aria-hidden="true">{pointLabel(points[index], report)}</text>)}
        </svg>
        <p className="min-h-5 text-center text-xs text-[#505759]" aria-live="polite">
          {active ? `${pointLabel(active, report)} · ${number(active.pageviews)} tampilan · ${number(active.sessions)} sesi${active.coverage === 'partial' ? ' · data sebagian' : ''}` : 'Arahkan kursor atau fokuskan titik untuk melihat detail.'}
        </p>
      </div>
      <details className="mt-3 text-xs">
        <summary className="w-fit cursor-pointer rounded font-semibold text-[#245C4D] focus-visible:outline-2 focus-visible:outline-offset-2">Lihat tabel data grafik</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-[#E1E5E1]" tabIndex={0} role="region" aria-label="Data grafik trafik">
          <table className="w-full text-left">
            <caption className="sr-only">Data kunjungan; tanda pisah berarti periode belum tercatat.</caption>
            <thead className="sticky top-0 bg-[#F4F5F2]"><tr>{['Waktu', 'Tampilan', 'Sesi', 'Pengunjung', 'Cakupan'].map((label) => <th key={label} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{label}</th>)}</tr></thead>
            <tbody>{points.map((point) => <tr key={point.label} className="border-t border-[#E1E5E1]">
              <th scope="row" className="whitespace-nowrap px-3 py-2 font-normal">{pointLabel(point, report)}</th>
              <td className="px-3 py-2 tabular-nums">{number(point.pageviews)}</td><td className="px-3 py-2 tabular-nums">{number(point.sessions)}</td><td className="px-3 py-2 tabular-nums">{number(point.visitors)}</td>
              <td className="whitespace-nowrap px-3 py-2">{point.coverage === 'unavailable' ? 'Belum tercatat' : point.coverage === 'partial' ? 'Sebagian' : 'Tercatat'}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export default function TrafficPanel() {
  const id = useId();
  const [query, setQuery] = useState({ period: '7d' });
  const [selection, setSelection] = useState('7d');
  const [dates, setDates] = useState({ startDate: '', endDate: '' });
  const [validation, setValidation] = useState('');
  const { data, error, isLoading, isValidating, mutate } = useSWR(['admin-website-traffic', query], () => getAdminTraffic(query), {
    revalidateOnFocus: false, refreshInterval: 0, shouldRetryOnError: false
  });
  const report = data?.data;
  const metrics = [
    { key: 'pageviews', label: 'Tampilan halaman', icon: Eye, description: 'Setiap pembukaan halaman publik, termasuk muat ulang.' },
    { key: 'sessions', label: 'Sesi kunjungan', icon: MousePointer2, description: 'Sesi aktif pada periode ini; sesi baru setelah 30 menit tanpa navigasi publik.' },
    { key: 'visitors', label: 'Pengunjung unik', icon: Users, description: 'Browser anonim berbeda, bukan jumlah orang atau akun.' }
  ];

  function applyCustom(event) {
    event.preventDefault();
    const duration = (Date.parse(dates.endDate) - Date.parse(dates.startDate)) / 86_400_000 + 1;
    if (!dates.startDate || !dates.endDate || !Number.isFinite(duration) || duration < 1 || duration > 90) {
      setValidation('Pilih rentang tanggal yang valid, maksimal 90 hari.');
      return;
    }
    setValidation('');
    setQuery({ period: 'custom', ...dates });
  }

  return (
    <section aria-labelledby={`${id}-title`} className="min-w-0 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-[#E8ECE8] pb-4 xl:flex-row xl:items-center">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]"><BarChart3 size={18} aria-hidden="true" /></span>
          <div><h2 id={`${id}-title`} className="text-sm font-bold text-[#17191B]">Trafik Website</h2><p className="mt-0.5 text-xs text-[#626A6C]">Kunjungan halaman publik VenueConnect.</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${id}-period`} className="text-xs font-medium text-[#505759]">Periode</label>
          <select id={`${id}-period`} value={selection} className={controlClass} onChange={(event) => {
            const period = event.target.value;
            setSelection(period); setValidation('');
            if (period !== 'custom') setQuery({ period });
            else if (report) setDates({ startDate: report.range.startDate, endDate: report.range.endDate });
          }}>
            <option value="today">Hari ini</option><option value="7d">7 hari terakhir</option><option value="30d">30 hari terakhir</option><option value="custom">Tanggal khusus</option>
          </select>
          <button type="button" onClick={() => mutate()} disabled={isValidating} className={`${controlClass} inline-flex items-center gap-1.5 disabled:opacity-50`}>
            <RefreshCw size={13} className={isValidating ? 'motion-safe:animate-spin' : ''} aria-hidden="true" />Perbarui
          </button>
        </div>
      </div>

      {selection === 'custom' && <form onSubmit={applyCustom} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-[#505759]" htmlFor={`${id}-start`}>Dari tanggal<input id={`${id}-start`} type="date" required max={report?.range.today} value={dates.startDate} onChange={(e) => setDates({ ...dates, startDate: e.target.value })} className={controlClass} /></label>
        <label className="flex flex-col gap-1 text-xs text-[#505759]" htmlFor={`${id}-end`}>Sampai tanggal<input id={`${id}-end`} type="date" required min={dates.startDate || undefined} max={report?.range.today} value={dates.endDate} onChange={(e) => setDates({ ...dates, endDate: e.target.value })} className={controlClass} /></label>
        <button type="submit" className="min-h-10 rounded-lg bg-[#245C4D] px-4 text-xs font-semibold text-white hover:bg-[#173B32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245C4D]">Terapkan</button>
        <span className="self-center text-xs text-[#626A6C]">Maksimal 90 hari. Klik Terapkan untuk memperbarui laporan.</span>
        {validation && <p role="alert" className="w-full text-xs text-[#B42318]">{validation}</p>}
      </form>}

      {error ? <div role="alert" className="mt-4 rounded-xl border border-[#F2C9C4] bg-[#FDECEB] p-4 text-sm text-[#B42318]">
        <p className="font-semibold">Data trafik gagal dimuat.</p><p className="mt-1 text-xs">{error.status === 403 ? 'Laporan trafik hanya tersedia untuk admin.' : 'Periksa koneksi dan kesiapan layanan analytics, lalu coba lagi.'}</p>
        <button type="button" onClick={() => mutate()} disabled={isValidating} className="mt-3 min-h-10 rounded-lg border border-[#B42318] px-3 text-xs font-semibold disabled:opacity-50">Coba lagi</button>
      </div> : isLoading || !report ? <div className="py-8 text-center text-sm text-[#626A6C]" role="status">Memuat trafik website…</div> : <>
        <div className="mt-3 flex flex-wrap justify-between gap-1 text-xs text-[#626A6C]">
          <span>{shortDate(`${report.range.startDate}T12:00:00Z`, 'UTC')} – {shortDate(`${report.range.endDate}T12:00:00Z`, 'UTC')} · {report.range.timeZone}</span>
          <span>Diperbarui {dateTime(report.generatedAt, report.range.timeZone)}</span>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {metrics.map(({ key, label, icon: Icon, description }) => <div key={key} className="rounded-xl border border-[#E1E5E1] bg-[#FCFDFC] p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#505759]"><span>{label}</span><Icon size={15} className="text-[#245C4D]" aria-hidden="true" /></div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[#17191B] tabular-nums">{number(report.current?.[key])}</p>
            <p className="mt-1 text-xs text-[#626A6C]">{!report.comparisonAvailable ? 'Pembanding belum tersedia' : report.changes[key] == null ? 'Periode sebelumnya 0; persentase tidak tersedia' : `${report.changes[key] > 0 ? '+' : ''}${number(report.changes[key])}% dibanding periode sebelumnya`}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-[#626A6C]">{description}</p>
          </div>)}
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#F4F5F2] p-3 text-xs leading-relaxed text-[#505759]">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{report.activatedAt ? `Data trafik mulai dikumpulkan sejak ${dateTime(report.activatedAt, report.range.timeZone)}.` : 'Tracking siap; data mulai tersedia setelah kunjungan publik pertama yang memenuhi syarat.'}
            {report.coverage === 'partial' && ' Periode terpilih hanya memiliki data sejak aktivasi.'}
            {report.coverage === 'unavailable' && report.activatedAt && ' Periode terpilih berada sebelum pencatatan dimulai.'}
            {' '}Bagian sebelum aktivasi tidak dihitung sebagai nol.
          </p>
        </div>
        {report.comparisonAvailable && <p className="mt-2 text-[11px] text-[#626A6C]">Pembanding: {dateTime(report.range.previousStart, report.range.timeZone)} – {dateTime(report.range.previousEnd, report.range.timeZone)}, dengan durasi yang sama.</p>}
        {report.current ? <div className="mt-5 grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <TrafficChart key={`${report.range.start}-${report.range.end}`} report={report} />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-[#17191B]">Halaman paling sering dikunjungi</h3>
            <div className="mt-2 overflow-x-auto rounded-xl border border-[#E1E5E1]">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">Peringkat halaman publik pada periode yang dipilih.</caption>
                <thead className="bg-[#F4F5F2] text-[#505759]"><tr><th scope="col" className="px-3 py-2.5 font-semibold">Halaman</th><th scope="col" className="px-3 py-2.5 text-right font-semibold">Tampilan</th><th scope="col" className="px-3 py-2.5 text-right font-semibold">Porsi</th></tr></thead>
                <tbody>{report.pages.length ? report.pages.map((page) => <tr key={page.path} className="border-t border-[#E1E5E1]">
                  <th scope="row" className="px-3 py-3 font-medium text-[#17191B]">{page.name}<span className="mt-0.5 block break-all text-[11px] font-normal text-[#626A6C]">{page.path}</span></th>
                  <td className="px-3 py-3 text-right tabular-nums">{number(page.pageviews)}</td><td className="px-3 py-3 text-right tabular-nums">{number(page.percentage)}%</td>
                </tr>) : <tr><td colSpan={3} className="px-3 py-6 text-center text-[#626A6C]">Belum ada kunjungan pada periode ini.</td></tr>}</tbody>
              </table>
            </div>
          </div>
        </div> : <p className="py-6 text-center text-sm text-[#626A6C]">Belum ada data tercatat untuk periode ini.</p>}
        <p className="mt-4 border-t border-[#E8ECE8] pt-3 text-[11px] leading-relaxed text-[#626A6C]">Pengunjung dihitung per browser anonim selama maksimal 90 hari. Penghapusan penyimpanan atau perangkat berbeda dapat dihitung ulang. Detail gedung digabungkan; parameter URL, halaman admin, dan trafik otomatis yang dikenali tidak dicatat. Pengunjung yang memblokir tracking tidak terukur. Sesi dan pengunjung unik dihitung ulang per periode, sehingga totalnya bukan penjumlahan nilai harian.</p>
      </>}
    </section>
  );
}

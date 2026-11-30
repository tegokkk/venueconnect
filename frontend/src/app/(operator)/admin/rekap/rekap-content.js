'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import {
  Building2,
  CalendarRange,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Users
} from 'lucide-react';

import StatusBadge from '@/components/booking/status-badge';
import {
  downloadAdminBookingRecap,
  getAdminBookingRecap
} from '@/lib/api-client';
import {
  CATEGORY_LABELS,
  formatWibDateTime
} from '@/lib/booking-constants';
import { formatErrorMessage } from '@/lib/error-utils';

const formatNumber = (value) =>
  value == null ? '—' : new Intl.NumberFormat('id-ID').format(value);

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Perminggu', desc: '8 minggu terakhir (per minggu)' },
  { value: 'month', label: 'Perbulan', desc: 'Januari – Desember tahun berjalan' },
  { value: 'year', label: 'Pertahun', desc: '5 tahun terakhir (per tahun)' }
];

const controlClass =
  'h-9 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none';

function triggerBrowserDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 15_000);
}

export default function AdminRekapContent() {
  const id = useId();
  const [period, setPeriod] = useState('week');
  const [buildingId, setBuildingId] = useState('ALL');
  const [previewTab, setPreviewTab] = useState('SUMMARY');
  const [downloadingKey, setDownloadingKey] = useState('');
  const [feedback, setFeedback] = useState(null);

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ['admin-booking-recap', period, buildingId],
    () => getAdminBookingRecap({ period, buildingId }),
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
      shouldRetryOnError: false
    }
  );

  const report = data?.data;
  const buildings = useMemo(() => report?.buildings || [], [report?.buildings]);
  const byBuilding = useMemo(() => report?.byBuilding || [], [report?.byBuilding]);
  const series = useMemo(() => report?.series || [], [report?.series]);
  const bookings = useMemo(() => report?.bookings || [], [report?.bookings]);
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

  const activePeriodMeta =
    PERIOD_OPTIONS.find((item) => item.value === period) || PERIOD_OPTIONS[0];

  const displayedBuildings = useMemo(() => {
    if (buildingId && buildingId !== 'ALL') {
      return byBuilding.filter((item) => item.buildingId === buildingId);
    }
    return byBuilding;
  }, [byBuilding, buildingId]);

  async function handleDownload(format, targetBuildingId = buildingId, targetLabel = selectedBuildingName) {
    const key = `${format}-${targetBuildingId}`;
    setDownloadingKey(key);
    setFeedback(null);
    try {
      const { blob, filename } = await downloadAdminBookingRecap({
        format,
        period,
        buildingId: targetBuildingId
      });
      triggerBrowserDownload(blob, filename);
      setFeedback({
        type: 'success',
        message: `Rekap ${format.toUpperCase()} untuk ${targetLabel} (${activePeriodMeta.label}) berhasil diunduh: ${filename}`
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: formatErrorMessage(err, `Gagal mengunduh rekap ${format.toUpperCase()}.`)
      });
    } finally {
      setDownloadingKey('');
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. Filter & Export Control Card */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-2 border-b border-[#E8ECE8] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
                <FileSpreadsheet size={15} aria-hidden="true" />
              </span>
              <h1 className="text-base font-bold tracking-tight text-[#17191B]">
                Rekap Laporan Peminjaman &amp; Penyewaan Gedung
              </h1>
              {report?.periodLabel && (
                <span className="rounded-md border border-[#E1E5E1] bg-[#F4F5F2] px-2 py-0.5 text-[11px] font-semibold text-[#505759]">
                  {report.periodLabel}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#626A6C]">
              Pilih <strong>Gedung</strong> dan <strong>Jangka Waktu</strong> pada dropdown di bawah — berkas <strong>PDF</strong> dan <strong>Excel (.xlsx)</strong> yang diunduh otomatis mengikuti pilihan Anda.
            </p>
          </div>

          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            className={`${controlClass} inline-flex shrink-0 items-center gap-1.5 hover:bg-[#F4F5F2] disabled:opacity-50`}
          >
            <RefreshCw
              size={12}
              className={isValidating ? 'motion-safe:animate-spin' : ''}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </button>
        </div>

        {/* Unified Filter Dropdowns + Direct Export Actions */}
        <div className="mt-3.5 flex flex-col gap-3 rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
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
                aria-label="Pilih gedung untuk rekap"
                value={buildingId}
                onChange={(event) => {
                  setBuildingId(event.target.value);
                  setFeedback(null);
                }}
                className={`${controlClass} max-w-[240px]`}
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
                <span>Jangka Waktu:</span>
              </label>
              <select
                id={`${id}-period`}
                aria-label="Pilih jangka waktu rekap"
                value={period}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setFeedback(null);
                }}
                className={controlClass}
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <span className="inline-flex items-center rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2.5 py-1 text-[11px] font-bold text-[#173B32]">
              Target: {selectedBuildingName} · {activePeriodMeta.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownload('pdf')}
              disabled={Boolean(downloadingKey)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B42318] disabled:opacity-50"
            >
              <FileText size={13} aria-hidden="true" />
              <span>
                {downloadingKey === `pdf-${buildingId}`
                  ? 'Menyiapkan PDF…'
                  : `Unduh PDF (${selectedBuildingName} · ${activePeriodMeta.label})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleDownload('xlsx')}
              disabled={Boolean(downloadingKey)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#245C4D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#173B32] disabled:opacity-50"
            >
              <FileSpreadsheet size={13} aria-hidden="true" />
              <span>
                {downloadingKey === `xlsx-${buildingId}`
                  ? 'Menyiapkan Excel…'
                  : `Unduh Excel (${selectedBuildingName} · ${activePeriodMeta.label})`}
              </span>
            </button>
          </div>
        </div>

        {/* Download Feedback Banner */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.type === 'error'
                ? 'border-[#F2C9C4] bg-[#FDECEB] text-[#B42318]'
                : 'border-[#B9DEC9] bg-[#E8F6EE] text-[#166534]'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-bold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Summary Metric Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#505759]">
              <span>Total Peminjaman</span>
              <FileSpreadsheet size={13} className="text-[#245C4D]" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-[#17191B] tabular-nums">
              {isLoading && !report ? '—' : formatNumber(totals.totalBookings)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#626A6C]">
              {formatNumber(totals.internalCount)} internal · {formatNumber(totals.rentalCount)} sewa
            </p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#505759]">
              <span>Peminjam Unik</span>
              <Users size={13} className="text-[#245C4D]" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-[#17191B] tabular-nums">
              {isLoading && !report ? '—' : formatNumber(totals.uniqueRequesters)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#626A6C]">Akun pemohon berbeda</p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#505759]">
              <span>Disetujui / Selesai</span>
              <CheckCircle2 size={13} className="text-[#245C4D]" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-[#17191B] tabular-nums">
              {isLoading && !report ? '—' : formatNumber(totals.confirmedCount)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#626A6C]">
              {formatNumber(totals.pendingCount)} masih dalam proses
            </p>
          </div>

          <div className="rounded-xl border border-[#D9DFD9] bg-[#FCFDFC] p-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#505759]">
              <span>Cakupan Aktif</span>
              <Building2 size={13} className="text-[#245C4D]" aria-hidden="true" />
            </div>
            <p className="mt-1.5 truncate text-base font-extrabold text-[#17191B]">
              {selectedBuildingName}
            </p>
            <p className="mt-1 text-[11px] text-[#626A6C]">
              Periode {activePeriodMeta.label} · 3 lembar Excel
            </p>
          </div>
        </div>
      </section>

      {/* 2. Live Preview Tabs */}
      <section className="rounded-2xl border border-[#D9DFD9] bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E5E1] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-bold text-[#17191B]">Pratinjau Isi Laporan Rekap</h2>
            <p className="text-[11px] text-[#626A6C]">
              Data di bawah ini akan diekspor secara lengkap ke file PDF dan Excel (.xlsx).
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-[#E1E5E1] bg-[#F4F5F2] p-1">
            {[
              { id: 'SUMMARY', label: `Tren ${activePeriodMeta.label}` },
              { id: 'BUILDINGS', label: `Tiap Gedung (${displayedBuildings.length})` },
              { id: 'DETAILS', label: `Rincian Pengajuan (${bookings.length})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewTab(tab.id)}
                className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                  previewTab === tab.id
                    ? 'bg-[#17191B] text-white shadow-xs'
                    : 'text-[#505759] hover:text-[#17191B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div role="alert" className="p-5 text-center text-xs text-[#B42318]">
            Gagal memuat pratinjau rekap laporan. Silakan klik Muat Ulang.
          </div>
        ) : isLoading && !report ? (
          <div className="p-8 text-center text-xs text-[#626A6C]" role="status">
            Memuat data rekap laporan…
          </div>
        ) : previewTab === 'SUMMARY' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E1E5E1] bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  <th className="py-3 pl-5 pr-3">Periode ({activePeriodMeta.label})</th>
                  <th className="px-3 py-3 text-right">Total Peminjaman</th>
                  <th className="px-3 py-3 text-right">Peminjaman Internal</th>
                  <th className="px-3 py-3 text-right">Penyewaan Umum</th>
                  <th className="px-3 py-3 text-right">Disetujui / Selesai</th>
                  <th className="py-3 pl-3 pr-5 text-right">Peminjam Unik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5E1]">
                {series.map((row) => (
                  <tr key={row.key} className="hover:bg-[#F8F9F7]">
                    <td className="py-2.5 pl-5 pr-3 font-semibold text-[#17191B]">
                      {row.fullLabel}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#17191B] tabular-nums">
                      {formatNumber(row.count)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#505759] tabular-nums">
                      {formatNumber(row.internalCount)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#505759] tabular-nums">
                      {formatNumber(row.rentalCount)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#245C4D] font-semibold tabular-nums">
                      {formatNumber(row.confirmedCount)}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right text-[#505759] tabular-nums">
                      {formatNumber(row.uniqueRequesters)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#C8D9D3] bg-[#E8F2EE]/60 font-bold text-[#173B32]">
                  <td className="py-3 pl-5 pr-3">TOTAL</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatNumber(totals.totalBookings)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatNumber(totals.internalCount)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatNumber(totals.rentalCount)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatNumber(totals.confirmedCount)}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right tabular-nums">
                    {formatNumber(totals.uniqueRequesters)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : previewTab === 'BUILDINGS' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E1E5E1] bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  <th className="py-3 pl-5 pr-3">Gedung / Ruang</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right">Internal</th>
                  <th className="px-3 py-3 text-right">Sewa</th>
                  <th className="px-3 py-3 text-right">Disetujui</th>
                  <th className="px-3 py-3 text-right">Peminjam</th>
                  <th className="px-3 py-3 text-right">Porsi</th>
                  <th className="py-3 pl-3 pr-5 text-right">Unduh Rekap Gedung</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5E1]">
                {displayedBuildings.map((b) => (
                  <tr key={b.buildingId} className="hover:bg-[#F8F9F7]">
                    <td className="py-2.5 pl-5 pr-3 font-semibold text-[#17191B]">{b.name}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#17191B] tabular-nums">
                      {formatNumber(b.count)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#505759] tabular-nums">
                      {formatNumber(b.internalCount)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#505759] tabular-nums">
                      {formatNumber(b.rentalCount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-[#245C4D] tabular-nums">
                      {formatNumber(b.confirmedCount)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#505759] tabular-nums">
                      {formatNumber(b.uniqueRequesters)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#505759] tabular-nums">
                      {formatNumber(b.percentage)}%
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownload('pdf', b.buildingId, b.name)}
                          disabled={Boolean(downloadingKey)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D9DFD9] bg-white px-2 text-[11px] font-semibold text-[#17191B] hover:border-[#B42318] hover:text-[#B42318] disabled:opacity-50"
                        >
                          <Download size={11} aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload('xlsx', b.buildingId, b.name)}
                          disabled={Boolean(downloadingKey)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 text-[11px] font-semibold text-[#173B32] hover:bg-[#245C4D] hover:text-white disabled:opacity-50"
                        >
                          <Download size={11} aria-hidden="true" />
                          <span>Excel</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E1E5E1] bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                  <th className="py-3 pl-5 pr-3">Kode &amp; Acara</th>
                  <th className="px-3 py-3">Gedung</th>
                  <th className="px-3 py-3">Pemohon</th>
                  <th className="px-3 py-3">Jadwal Mulai (WIB)</th>
                  <th className="px-3 py-3">Diajukan (WIB)</th>
                  <th className="py-3 pl-3 pr-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5E1]">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[#626A6C]">
                      Belum ada pengajuan peminjaman pada periode dan gedung terpilih.
                    </td>
                  </tr>
                ) : (
                  bookings.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F8F9F7]">
                      <td className="py-2.5 pl-5 pr-3">
                        <Link
                          href={`/admin/pengajuan/${row.id}`}
                          className="font-mono text-[11px] font-bold text-[#245C4D] hover:underline"
                        >
                          {row.publicReference}
                        </Link>
                        <p className="mt-0.5 font-semibold text-[#17191B]">{row.eventName}</p>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#17191B]">
                        {row.building?.name || '-'}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-[#17191B]">{row.requester?.name || '-'}</p>
                        <p className="text-[11px] text-[#626A6C]">
                          {CATEGORY_LABELS[row.applicantCategory] || row.applicantCategory || '-'}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[#505759]">
                        {formatWibDateTime(row.startsAt)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[#505759]">
                        {formatWibDateTime(row.createdAt)}
                      </td>
                      <td className="py-2.5 pl-3 pr-5">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

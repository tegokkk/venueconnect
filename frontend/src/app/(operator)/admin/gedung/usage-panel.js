'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  RotateCcw
} from 'lucide-react';
import {
  ApiRequestError,
  completeAdminBooking,
  getAdminUsage,
  getCurrentUser,
  recordKeyHandover,
  recordKeyReturn
} from '@/lib/api-client';
import { formatDateTime } from '@/lib/formatters';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';

function messageFor(error, isCompletion) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return isCompletion
      ? 'Penyelesaian akhir (COMPLETED) memerlukan akun ADMIN Subbagian Rumah Tangga.'
      : 'Pencatatan kunci memerlukan akun Petugas Gedung (BUILDING_OFFICER) yang ditugaskan untuk gedung ini.';
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
}

const FILTER_TABS = [
  { id: 'ALL', label: 'Semua Terkonfirmasi' },
  { id: 'WAITING_HANDOVER', label: 'Menunggu Penyerahan (Check-in)' },
  { id: 'IN_USE', label: 'Sedang Digunakan (Check-out)' },
  { id: 'OVERDUE', label: 'Terlambat / Melewati Jadwal' },
  { id: 'RETURNED', label: 'Kunci Kembali (Siap Ditutup)' }
];

export default function UsagePanel({ mode = 'handover', defaultFilter = 'ALL' }) {
  const isCompletion = mode === 'completion';
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [pageMeta, setPageMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState({});
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [stageFilter, setStageFilter] = useState(defaultFilter);
  const [userRoles, setUserRoles] = useState([]);

  useEffect(() => {
    getCurrentUser()
      .then((res) => {
        if (Array.isArray(res?.data?.roles)) {
          setUserRoles(res.data.roles);
        }
      })
      .catch(() => null);
  }, []);

  const canRecordHandover = userRoles.includes('BUILDING_OFFICER');
  const canCompleteBooking = userRoles.includes('ADMIN');

  const refresh = useCallback(async () => {
    try {
      const stageParam = stageFilter !== 'ALL' ? stageFilter : '';
      const result = await getAdminUsage({ page, pageSize: 20, stage: stageParam });
      if (page > 1 && result.data?.length === 0) {
        setPage(page - 1);
        return;
      }
      setRows(result.data ?? []);
      setPageMeta(result.meta ?? null);
    } catch (loadError) {
      setError(messageFor(loadError, isCompletion));
    } finally {
      setLoading(false);
    }
  }, [page, stageFilter, isCompletion]);

  useEffect(() => {
    let cancelled = false;
    const stageParam = stageFilter !== 'ALL' ? stageFilter : '';
    getAdminUsage({ page, pageSize: 20, stage: stageParam })
      .then((result) => {
        if (!cancelled) {
          setRows(result.data ?? []);
          setPageMeta(result.meta ?? null);
        }
      })
      .catch((loadError) => {
        if (!cancelled) setError(messageFor(loadError, isCompletion));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, stageFilter, isCompletion]);

  const setDraft = (id, key, value) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], [key]: value } }));
  };

  const executeComplete = async (row) => {
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      await completeAdminBooking(row.id);
      setNotice(`Penggunaan ${row.publicReference} berhasil diselesaikan (COMPLETED).`);
      await refresh();
    } catch (actionError) {
      setError(messageFor(actionError, true));
    } finally {
      setBusyId('');
      setConfirmTarget(null);
    }
  };

  const runAction = async (row, action) => {
    if (action === 'complete') {
      setConfirmTarget(row);
      return;
    }

    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const draft = drafts[row.id] ?? {};
      if (action === 'handover') {
        await recordKeyHandover(row.id, {
          conditionBefore: draft.conditionBefore?.trim() || undefined,
          notes: draft.notes?.trim() || undefined
        });
        setNotice(`Penyerahan kunci (Check-in) ${row.publicReference} berhasil dicatat.`);
      } else if (action === 'return') {
        await recordKeyReturn(row.id, {
          conditionAfter: draft.conditionAfter?.trim() || undefined,
          notes: draft.notes?.trim() || undefined
        });
        setNotice(`Pengembalian kunci (Check-out) ${row.publicReference} berhasil dicatat.`);
      }
      await refresh();
    } catch (actionError) {
      setError(messageFor(actionError, false));
    } finally {
      setBusyId('');
    }
  };

  const filteredRows = useMemo(() => {
    const now = new Date();
    return rows.filter((row) => {
      const handover = row.usageHandover;
      const isOverdue = new Date(row.endsAt) < now && !handover?.keyReturnedAt;
      if (stageFilter === 'WAITING_HANDOVER') return !handover;
      if (stageFilter === 'IN_USE') return Boolean(handover?.keyGivenAt && !handover?.keyReturnedAt);
      if (stageFilter === 'OVERDUE') return isOverdue;
      if (stageFilter === 'RETURNED') return Boolean(handover?.keyReturnedAt);
      return true;
    });
  }, [rows, stageFilter]);

  return (
    <section
      aria-labelledby="usage-panel-title"
      className="space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:px-5 sm:py-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E5E1] pb-3">
        <div className="flex items-center gap-2">
          <h2 id="usage-panel-title" className="text-base font-bold text-[#17191B]">
            {isCompletion
              ? 'Penyelesaian Penggunaan Gedung'
              : 'Serah-Terima Kunci & Penggunaan'}
          </h2>
          {pageMeta && (
            <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
              {pageMeta.total} agenda
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setLoading(true);
            setError('');
            refresh();
          }}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg text-xs"
        >
          <RotateCcw size={12} />
          <span>Muat Ulang</span>
        </Button>
      </header>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E1E5E1] bg-[#F4F5F2] p-1">
        {FILTER_TABS.map((tab) => {
          const active = stageFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setError('');
                setStageFilter(tab.id);
                setPage(1);
              }}
              className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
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

      {error && (
        <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-xs font-medium text-[#991B1B]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-[#A7F3D0] bg-[#DCFCE7] p-3.5 text-xs font-medium text-[#166534]">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-[#F4F5F2]" />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-8 text-center text-xs text-[#626A6C]">
          Tidak ada pengajuan terkonfirmasi pada kategori tahapan ini.
        </div>
      ) : (
        <ul className="space-y-3.5">
          {filteredRows.map((row) => {
            const handover = row.usageHandover;
            const draft = drafts[row.id] ?? {};
            const busy = busyId === row.id;
            const isOverdue = new Date(row.endsAt) < new Date() && !handover?.keyReturnedAt;

            return (
              <li
                key={row.id}
                className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
                  isOverdue
                    ? 'border-[#F2C9C4] bg-[#FDECEB]/25'
                    : 'border-[#E1E5E1] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold tracking-tight text-[#17191B] whitespace-nowrap">
                        {row.publicReference}
                      </span>
                      <span className="text-sm font-bold text-[#17191B]">
                        · {row.building?.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                          row.bookingType === 'RENTAL'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {row.bookingType === 'RENTAL' ? 'Penyewaan' : 'Peminjaman'}
                      </span>
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#F2C9C4] bg-[#FDECEB] px-2 py-0.5 text-[10px] font-bold text-[#B42318] whitespace-nowrap">
                          <AlertTriangle size={11} />
                          <span>Melewati Jadwal Selesai</span>
                        </span>
                      )}
                    </div>
                    {row.eventName && (
                      <p className="mt-1 text-xs font-bold text-[#17191B]">
                        {row.eventName}
                        {row.requester?.name ? (
                          <span className="font-normal text-[#626A6C]"> — Pemohon: {row.requester.name}</span>
                        ) : null}
                      </p>
                    )}
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#505759]">
                      <Clock size={12} className="text-[#245C4D]" />
                      <span>
                        Jadwal: {formatDateTime(row.startsAt)} – {formatDateTime(row.endsAt)} (WIB)
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        !handover
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : handover.keyReturnedAt
                            ? 'border-[#B9DEC9] bg-[#E8F6EE] text-[#166534]'
                            : 'border-blue-200 bg-blue-50 text-blue-800'
                      }`}
                    >
                      <KeyRound size={12} />
                      <span>
                        {!handover
                          ? 'Belum Serah Kunci (Check-in)'
                          : handover.keyReturnedAt
                            ? 'Kunci Sudah Kembali'
                            : 'Sedang Digunakan (Kunci Dibawa)'}
                      </span>
                    </span>

                    <Link
                      href={`/admin/pengajuan/${row.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#D9DFD9] bg-white px-2.5 py-1 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                    >
                      <span>Detail</span>
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>
                </div>

                {handover && (
                  <div className="mt-2.5 rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] px-3 py-2 text-xs text-[#3B4042]">
                    <p className="font-medium">
                      Diserahkan: <strong>{formatDateTime(handover.keyGivenAt)} WIB</strong>
                      {handover.keyReturnedAt
                        ? ` · Dikembalikan: ${formatDateTime(handover.keyReturnedAt)} WIB`
                        : ''}
                    </p>
                    {handover.conditionBefore && (
                      <p className="mt-0.5 text-[11px] text-[#626A6C]">
                        Kondisi awal: {handover.conditionBefore}
                      </p>
                    )}
                    {handover.conditionAfter && (
                      <p className="mt-0.5 text-[11px] text-[#626A6C]">
                        Kondisi akhir: {handover.conditionAfter}
                      </p>
                    )}
                  </div>
                )}

                {!isCompletion && canRecordHandover && (
                  <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                    {!handover ? (
                      <label className="text-xs font-semibold text-[#505759]">
                        Kondisi Ruang Sebelum Penggunaan (Check-in)
                        <textarea
                          rows={2}
                          maxLength={1000}
                          placeholder="Contoh: Kunci ruang utama & AC diserahkan lengkap, proyektor berfungsi normal."
                          value={draft.conditionBefore ?? ''}
                          onChange={(event) =>
                            setDraft(row.id, 'conditionBefore', event.target.value)
                          }
                          className="mt-1 block w-full rounded-xl border border-[#D9DFD9] bg-[#F4F5F2]/50 px-3 py-2 text-xs text-[#17191B] focus:border-[#245C4D] focus:bg-white focus:outline-none"
                        />
                      </label>
                    ) : !handover.keyReturnedAt ? (
                      <label className="text-xs font-semibold text-[#505759]">
                        Kondisi Ruang Saat Pengembalian (Check-out)
                        <textarea
                          rows={2}
                          maxLength={1000}
                          placeholder="Contoh: Kunci dikembalikan, kursi rapi, AC dan lampu sudah dimatikan."
                          value={draft.conditionAfter ?? ''}
                          onChange={(event) =>
                            setDraft(row.id, 'conditionAfter', event.target.value)
                          }
                          className="mt-1 block w-full rounded-xl border border-[#D9DFD9] bg-[#F4F5F2]/50 px-3 py-2 text-xs text-[#17191B] focus:border-[#245C4D] focus:bg-white focus:outline-none"
                        />
                      </label>
                    ) : (
                      <p className="text-xs font-medium text-[#166534]">
                        Kunci sudah dikembalikan. Admin dapat menekan tombol Selesaikan Penggunaan di bawah.
                      </p>
                    )}

                    {!handover?.keyReturnedAt && (
                      <label className="text-xs font-semibold text-[#505759]">
                        Catatan Petugas / Perlengkapan Tambahan
                        <textarea
                          rows={2}
                          maxLength={2000}
                          placeholder="Catatan serah-terima atau temuan kerusakan (jika ada)..."
                          value={draft.notes ?? handover?.notes ?? ''}
                          onChange={(event) => setDraft(row.id, 'notes', event.target.value)}
                          className="mt-1 block w-full rounded-xl border border-[#D9DFD9] bg-[#F4F5F2]/50 px-3 py-2 text-xs text-[#17191B] focus:border-[#245C4D] focus:bg-white focus:outline-none"
                        />
                      </label>
                    )}
                  </div>
                )}

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E5E1] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {canRecordHandover ? (
                      !handover ? (
                        <Button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(row, 'handover')}
                          className="rounded-xl text-xs font-semibold"
                        >
                          {busy ? 'Menyimpan…' : 'Catat Penyerahan Kunci (Check-in)'}
                        </Button>
                      ) : !handover.keyReturnedAt ? (
                        <Button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(row, 'return')}
                          className="rounded-xl text-xs font-semibold"
                        >
                          {busy ? 'Menyimpan…' : 'Catat Pengembalian Kunci (Check-out)'}
                        </Button>
                      ) : null
                    ) : (
                      !handover?.keyReturnedAt && (
                        <span className="rounded-lg border border-[#D9DFD9] bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-medium text-[#505759]">
                          Check-in &amp; Check-out kunci dicatat oleh akun Petugas Gedung (BUILDING_OFFICER)
                        </span>
                      )
                    )}

                    {canCompleteBooking && handover?.keyGivenAt && handover?.keyReturnedAt && new Date(row.startsAt) <= new Date() && (
                      <Button
                        type="button"
                        variant={handover?.keyReturnedAt ? 'default' : 'outline'}
                        disabled={busy}
                        onClick={() => runAction(row, 'complete')}
                        className="inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold"
                      >
                        <CheckCircle2 size={13} />
                        <span>{busy ? 'Menyimpan…' : 'Selesaikan Penggunaan (Admin)'}</span>
                      </Button>
                    )}
                  </div>

                  {handover && !handover.keyReturnedAt && (
                    <span className="text-[11px] text-[#626A6C]">
                      Kembalikan kunci terlebih dahulu sebelum menutup penggunaan.
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && !error && pageMeta?.totalPages > 1 && (
        <nav aria-label="Halaman penggunaan gedung" className="flex items-center justify-center gap-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => {
              setLoading(true);
              setError('');
              setPage((current) => current - 1);
            }}
            className="rounded-xl text-xs"
          >
            Sebelumnya
          </Button>
          <span className="text-xs text-[#626A6C]">
            Halaman {pageMeta.page} dari {pageMeta.totalPages}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={page >= pageMeta.totalPages}
            onClick={() => {
              setLoading(true);
              setError('');
              setPage((current) => current + 1);
            }}
            className="rounded-xl text-xs"
          >
            Berikutnya
          </Button>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Konfirmasi Penyelesaian Penggunaan"
        description={
          confirmTarget
            ? `Tandai penggunaan untuk ${confirmTarget.publicReference} (${confirmTarget.building?.name}) sebagai selesai (COMPLETED)? Tindakan ini akan mengakhiri siklus peminjaman/penyewaan.`
            : ''
        }
        confirmLabel="Ya, Selesaikan"
        cancelLabel="Batal"
        busy={Boolean(busyId)}
        onConfirm={() => executeComplete(confirmTarget)}
        onCancel={() => setConfirmTarget(null)}
      />
    </section>
  );
}

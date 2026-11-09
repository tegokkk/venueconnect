'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';
import { ApiRequestError, decideApproval, getMyPendingApprovals } from '@/lib/api-client';
import { useSessionAvailability } from '@/hooks/use-session-availability';
import { localDateTimeToIso } from '@/lib/formatters';
import { formatBookingDate } from '@/lib/booking-display';
import ConfirmDialog from '@/components/ui/confirm-dialog';

function errorMessage(error) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return 'Masuk dengan akun APPROVER yang ditugaskan untuk gedung ini, atau akun ADMIN Subbagian Rumah Tangga.';
  }
  return error instanceof Error ? error.message : 'Antrean persetujuan belum dapat dimuat.';
}

export default function ApprovalQueuePage() {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [deadlines, setDeadlines] = useState({});
  const [steps, setSteps] = useState([]);
  const [meta, setMeta] = useState(null);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDecision, setPendingDecision] = useState(null); // { step, decision, note, paymentDueAt }
  const developmentActionsEnabled = useSessionAvailability();

  useEffect(() => {
    let cancelled = false;
    getMyPendingApprovals({ page, pageSize: 20 })
      .then((response) => {
        if (cancelled) return;
        if (!Array.isArray(response.data)) throw new Error('Respons antrean persetujuan tidak valid.');
        setSteps(response.data);
        setMeta(response.meta ?? null);
      })
      .catch((requestError) => {
        if (!cancelled) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const reload = () => {
    setLoading(true);
    setError('');
    setReloadKey((value) => value + 1);
  };

  const requestDecision = (step, decision) => {
    const note = notes[step.id]?.trim() ?? '';
    if (decision === 'REJECT' && note.length < 3) {
      setError('Alasan penolakan wajib diisi minimal 3 karakter pada kolom catatan keputusan.');
      return;
    }
    const paymentDueAt =
      step.booking.bookingType === 'RENTAL' && decision === 'APPROVE'
        ? localDateTimeToIso(deadlines[step.id] || '')
        : undefined;
    // eslint-disable-next-line react-hooks/purity
    const nowMs = Date.now();
    if (
      step.booking.bookingType === 'RENTAL' &&
      decision === 'APPROVE' &&
      (!paymentDueAt || Date.parse(paymentDueAt) <= nowMs || Date.parse(paymentDueAt) >= Date.parse(step.booking.startsAt))
    ) {
      setError('Tentukan tenggat pembayaran setelah waktu sekarang dan sebelum waktu kegiatan dimulai (WIB).');
      return;
    }
    setError('');
    setPendingDecision({ step, decision, note, paymentDueAt });
  };

  const executeDecision = async () => {
    if (!pendingDecision) return;
    const { step, decision, note, paymentDueAt } = pendingDecision;
    setBusyId(step.id);
    setError('');
    setNotice('');
    try {
      await decideApproval(step.booking.id, decision, note, paymentDueAt);
      setNotice(`Keputusan ${decision === 'REJECT' ? 'penolakan' : 'persetujuan'} untuk ${step.booking.publicReference} berhasil dicatat.`);
      setPendingDecision(null);
      reload();
    } catch (requestError) {
      setError(errorMessage(requestError));
      setPendingDecision(null);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">
            Ruang Kerja APPROVER &amp; ADMIN
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#17191B] sm:text-3xl">
            Antrean Persetujuan Berkas
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#626A6C]">
            Pengajuan untuk gedung yang ditugaskan kepada Anda muncul di sini setelah diperiksa oleh ADMIN Subbagian Rumah Tangga.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
        >
          <RotateCcw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>Muat Ulang</span>
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-[16px] border border-[#991B1B]/25 bg-[#FEE2E2] p-4 text-sm font-medium text-[#991B1B]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-[16px] border border-[#166534]/25 bg-[#DCFCE7] p-4 text-sm font-medium text-[#166534]">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="rounded-[18px] border border-[#E1E5E1] bg-white p-6 text-sm text-[#626A6C]">
          Memuat antrean persetujuan…
        </p>
      ) : error ? null : steps.length === 0 ? (
        <div role="status" className="rounded-[18px] border border-[#E1E5E1] bg-white p-8 text-center text-sm text-[#626A6C]">
          <p className="font-bold text-[#17191B]">Tidak ada pengajuan yang menunggu keputusan Anda saat ini.</p>
          <p className="mt-1">Pengajuan yang telah diperiksa oleh ADMIN akan tampil pada daftar ini.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {steps.map((step) => (
            <li key={step.id} className="rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E1E5E1] pb-4">
                <div>
                  <span className="font-mono text-sm font-bold text-[#245C4D]">{step.booking.publicReference}</span>
                  <h2 className="mt-1 text-xl font-bold text-[#17191B]">{step.booking.eventName}</h2>
                </div>
                <Link
                  href={`/admin/pengajuan/${step.booking.id}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-4 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE]"
                >
                  <span>Lihat Rincian Lengkap</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </Link>
              </div>

              <dl className="mt-4 grid gap-3 rounded-[16px] bg-[#F4F5F2] p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Gedung</dt>
                  <dd className="mt-1 font-semibold text-[#17191B]">{step.booking.building.name}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Skema &amp; Pemohon</dt>
                  <dd className="mt-1 font-semibold text-[#17191B]">
                    {{
                      UMUM: 'Penyewaan luar kampus',
                      DOSEN_PEGAWAI: 'Peminjaman dosen / pegawai Polinela',
                      MAHASISWA: 'Peminjaman mahasiswa Polinela'
                    }[step.booking.applicantCategory] ?? 'Kategori belum tersedia'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Jadwal Kegiatan (WIB)</dt>
                  <dd className="mt-1 font-mono text-xs font-semibold text-[#17191B]">
                    {formatBookingDate(step.booking.startsAt)} – {formatBookingDate(step.booking.endsAt)}
                  </dd>
                </div>
              </dl>

              {developmentActionsEnabled && (
                <div className="mt-5 space-y-4 pt-2">
                  {step.booking.bookingType === 'RENTAL' && (
                    <div>
                      <label htmlFor={`deadline-${step.id}`} className="block text-sm font-semibold text-[#17191B]">
                        Tenggat Pembayaran Sewa (WIB) — Wajib diisi bila disetujui
                      </label>
                      <input
                        id={`deadline-${step.id}`}
                        type="datetime-local"
                        value={deadlines[step.id] ?? ''}
                        onChange={(event) =>
                          setDeadlines((current) => ({ ...current, [step.id]: event.target.value }))
                        }
                        className="mt-1.5 block min-h-11 w-full max-w-sm rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 text-sm text-[#17191B]"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor={`approval-note-${step.id}`} className="block text-sm font-semibold text-[#17191B]">
                      Catatan Keputusan (Alasan wajib diisi minimal 3 karakter bila menolak)
                    </label>
                    <textarea
                      id={`approval-note-${step.id}`}
                      value={notes[step.id] ?? ''}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [step.id]: event.target.value }))
                      }
                      maxLength={2000}
                      rows={2}
                      placeholder="Tuliskan catatan persetujuan atau alasan penolakan..."
                      className="mt-1.5 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => requestDecision(step, 'APPROVE')}
                      disabled={busyId === step.id}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:opacity-50"
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>Setujui Pengajuan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDecision(step, 'REJECT')}
                      disabled={busyId === step.id || (notes[step.id]?.trim().length ?? 0) < 3}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#991B1B]/30 bg-white px-5 py-2.5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50"
                    >
                      <XCircle size={16} aria-hidden="true" />
                      <span>Tolak Pengajuan</span>
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {meta?.totalPages > 1 && (
        <nav aria-label="Halaman persetujuan" className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError('');
              setPage((value) => Math.max(1, value - 1));
            }}
            disabled={page <= 1 || loading}
            className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <span className="text-sm font-medium text-[#626A6C]">
            Halaman {page} dari {meta.totalPages}
          </span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError('');
              setPage((value) => Math.min(meta.totalPages, value + 1));
            }}
            disabled={page >= meta.totalPages || loading}
            className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
          >
            Berikutnya
          </button>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(pendingDecision)}
        title={
          pendingDecision?.decision === 'REJECT'
            ? `Tolak pengajuan ${pendingDecision?.step?.booking?.publicReference}?`
            : `Setujui pengajuan ${pendingDecision?.step?.booking?.publicReference}?`
        }
        description={
          pendingDecision?.decision === 'REJECT'
            ? `Pengajuan "${pendingDecision?.step?.booking?.eventName}" akan ditolak dengan alasan: "${pendingDecision?.note}".`
            : `Pengajuan "${pendingDecision?.step?.booking?.eventName}" pada ${pendingDecision?.step?.booking?.building?.name} akan disetujui.`
        }
        confirmLabel={pendingDecision?.decision === 'REJECT' ? 'Ya, tolak pengajuan' : 'Ya, setujui pengajuan'}
        cancelLabel="Batal"
        variant={pendingDecision?.decision === 'REJECT' ? 'destructive' : 'primary'}
        busy={Boolean(busyId)}
        onConfirm={executeDecision}
        onCancel={() => setPendingDecision(null)}
      />
    </div>
  );
}

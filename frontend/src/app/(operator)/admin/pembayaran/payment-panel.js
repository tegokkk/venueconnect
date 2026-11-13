'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ApiRequestError, downloadPaymentProof, getAdminPendingPayments, rejectAdminPayment, verifyAdminPayment } from '@/lib/api-client';
import { formatDateTime } from '@/lib/formatters';
import ConfirmDialog from '@/components/ui/confirm-dialog';

function formatAmount(amount, currency) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency }).format(value);
}

function messageFor(error) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return 'Akses memerlukan akun verifier pembayaran yang aktif. Hubungi ADMIN Subbagian Rumah Tangga.';
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
}

function safeDownloadName(value) {
  const fileName = typeof value === 'string' ? value.split(/[\\/]/).pop() : '';
  return fileName?.replace(/[\x00-\x1f<>:"|?*]/g, '_') || 'bukti-pembayaran';
}

export default function PaymentPanel() {
  const [payments, setPayments] = useState([]);
  const [page, setPage] = useState(1);
  const [pageMeta, setPageMeta] = useState(null);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [proofDownloadingId, setProofDownloadingId] = useState('');
  const [proofDownloadError, setProofDownloadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmPayment, setConfirmPayment] = useState(null);
  const [rejectPaymentTarget, setRejectPaymentTarget] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const result = await getAdminPendingPayments({ page, pageSize: 20 });
      if (page > 1 && result.data?.length === 0) {
        setPage(page - 1);
        return;
      }
      setPayments(result.data ?? []);
      setPageMeta(result.meta ?? null);
    } catch (loadError) {
      setError(messageFor(loadError));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    let cancelled = false;
    getAdminPendingPayments({ page, pageSize: 20 })
      .then((result) => { if (!cancelled) { setPayments(result.data ?? []); setPageMeta(result.meta ?? null); } })
      .catch((loadError) => { if (!cancelled) setError(messageFor(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page]);

  const verify = async (payment) => {
    setBusyId(payment.id);
    setError('');
    setNotice('');
    try {
      await verifyAdminPayment(payment.id, notes[payment.id]?.trim() ?? '');
      setNotice(`Pembayaran ${payment.booking.publicReference} terverifikasi; booking dikonfirmasi.`);
      await refresh();
    } catch (verifyError) {
      setError(messageFor(verifyError));
    } finally {
      setBusyId('');
    }
  };

  const confirmReject = async () => {
    if (!rejectPaymentTarget) return;
    const payment = rejectPaymentTarget;
    const reason = notes[payment.id]?.trim() ?? '';
    setRejectPaymentTarget(null);
    if (reason.length < 3) return;
    setBusyId(payment.id);
    setError('');
    setNotice('');
    try {
      await rejectAdminPayment(payment.id, reason);
      setNotice(`Referensi pembayaran ${payment.booking.publicReference} ditolak; pemohon dapat mengirim referensi baru.`);
      await refresh();
    } catch (rejectError) {
      setError(messageFor(rejectError));
    } finally {
      setBusyId('');
    }
  };

  const downloadProof = async (payment) => {
    setProofDownloadingId(payment.id);
    setProofDownloadError('');
    try {
      const blob = await downloadPaymentProof(payment.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = safeDownloadName(payment.proof?.fileName);
      window.document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (downloadError) {
      setProofDownloadError(messageFor(downloadError));
    } finally {
      setProofDownloadingId('');
    }
  };

  return (
    <section aria-labelledby="payment-panel-title" className="space-y-3.5 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:px-5 sm:py-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E5E1] pb-3">
        <div className="flex items-center gap-2">
          <h2 id="payment-panel-title" className="text-base font-bold text-[#17191B]">Verifikasi Pembayaran</h2>
          {pageMeta && (
            <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
              {pageMeta.total} menunggu
            </span>
          )}
        </div>
        <button type="button" onClick={() => { setLoading(true); setError(''); refresh(); }} disabled={loading} className="inline-flex h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50">Muat Ulang</button>
      </header>
      {error && <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs font-semibold text-[#991B1B]">{error}</p>}
      {proofDownloadError && <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs font-semibold text-[#991B1B]">{proofDownloadError}</p>}
      {notice && <p role="status" className="rounded-xl border border-[#A7F3D0] bg-[#DCFCE7] p-3 text-xs font-semibold text-[#166534]">{notice}</p>}
      {loading ? <p role="status" className="py-8 text-center text-xs text-[#626A6C]">Memuat antrean verifikasi…</p> : error ? null : payments.length === 0 ? (
        <div className="rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-8 text-center text-xs text-[#626A6C]">Tidak ada pembayaran yang menunggu verifikasi.</div>
      ) : (
        <ul className="space-y-3.5">
          {payments.map((payment) => (
            <li key={payment.id} className="rounded-xl border border-[#D9DFD9] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#17191B]">
                    <span className="font-mono tracking-tight text-[#245C4D] whitespace-nowrap">
                      {payment.booking.publicReference}
                    </span>{' '}
                    · <span>{payment.booking.building.name}</span>
                  </h3>
                  <p className="mt-0.5 text-xs font-semibold text-[#245C4D]">{formatAmount(payment.amount, payment.currency)}{payment.method ? ` · ${payment.method}` : ''}</p>
                  <p className="mt-0.5 text-[11px] text-[#626A6C]">Dibuat {formatDateTime(payment.createdAt)} · Tenggat {payment.dueAt ? formatDateTime(payment.dueAt) : 'belum ditetapkan'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#854D0E]">{payment.verificationOverdue ? 'Melewati Tenggat' : 'Menunggu Verifikasi'}</span>
                  {payment.booking?.id && (
                    <Link
                      href={`/admin/pengajuan/${payment.booking.id}`}
                      className="inline-flex min-h-11 sm:h-8 items-center gap-1 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                    >
                      <span>Detail</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
              {payment.reference && <p className="mt-2.5 text-xs font-medium text-[#17191B]">Referensi: <span className="font-mono font-bold tracking-tight whitespace-nowrap">{payment.reference}</span></p>}
              {payment.proof ? <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D9DFD9] bg-[#F8F9F7] p-3 text-xs text-[#17191B]">
                <p className="min-w-0 break-all">Bukti: <strong>{payment.proof.fileName}</strong> · {Math.ceil(payment.proof.fileSize / 1024)} KB · diunggah {formatDateTime(payment.proof.uploadedAt)}</p>
                <button type="button" onClick={() => downloadProof(payment)} disabled={Boolean(proofDownloadingId) || busyId === payment.id} className="inline-flex min-h-11 sm:h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#245C4D] hover:bg-[#E8F2EE] disabled:opacity-50">{proofDownloadingId === payment.id ? 'Mengunduh…' : 'Unduh Bukti'}</button>
              </div> : <p className="mt-2.5 rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/60 p-2.5 text-xs text-[#854D0E]">Bukti pembayaran belum diunggah oleh pemohon.</p>}
              <label className="mt-3 block text-xs font-bold text-[#17191B]">Catatan Keputusan (Wajib diisi minimal 3 karakter)
                <textarea rows={2} maxLength={2000} value={notes[payment.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [payment.id]: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D9DFD9] px-3 py-2 text-xs font-normal" />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busyId === payment.id || !(notes[payment.id]?.trim())} onClick={() => setConfirmPayment(payment)} className="inline-flex min-h-11 sm:h-9 items-center rounded-lg bg-[#17191B] px-3.5 text-xs font-semibold text-white hover:bg-[#245C4D] disabled:opacity-50">{busyId === payment.id ? 'Memproses…' : 'Verifikasi & Konfirmasi'}</button>
                <button type="button" disabled={busyId === payment.id || (notes[payment.id]?.trim().length ?? 0) < 3} onClick={() => setRejectPaymentTarget(payment)} className="inline-flex min-h-11 sm:h-9 items-center rounded-lg border border-[#FECACA] bg-white px-3.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50">Tolak Referensi</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && pageMeta?.totalPages > 1 && <nav aria-label="Halaman antrean pembayaran" className="flex items-center justify-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setError(''); setPage((current) => current - 1); }} className="inline-flex min-h-11 sm:h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] disabled:opacity-50">Sebelumnya</button>
        <span className="text-xs text-[#626A6C]">Halaman {pageMeta.page} dari {pageMeta.totalPages}</span>
        <button type="button" disabled={page >= pageMeta.totalPages} onClick={() => { setLoading(true); setError(''); setPage((current) => current + 1); }} className="inline-flex min-h-11 sm:h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] disabled:opacity-50">Berikutnya</button>
      </nav>}
      <ConfirmDialog
        open={Boolean(confirmPayment)}
        title="Konfirmasi Verifikasi Pembayaran"
        description={
          confirmPayment
            ? `Pembayaran ${confirmPayment.booking.publicReference} akan ditandai terverifikasi dan booking terkait dikonfirmasi. Cocokkan transfer dengan catatan resmi BLU sebelum melanjutkan.`
            : ''
        }
        confirmLabel="Konfirmasi Verifikasi"
        cancelLabel="Kembali"
        busy={Boolean(confirmPayment && busyId === confirmPayment.id)}
        onConfirm={async () => {
          const payment = confirmPayment;
          setConfirmPayment(null);
          await verify(payment);
        }}
        onCancel={() => setConfirmPayment(null)}
      >
        {confirmPayment && (
          <div className="space-y-2">
            {!confirmPayment.proof && (
              <p className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/60 p-3 text-sm text-[#854D0E]">
                Bukti belum diunggah. Pastikan verifikasi manual sudah dilakukan terhadap catatan resmi.
              </p>
            )}
            <p className="rounded-lg bg-[#F6F8F7] p-3 text-sm text-[#1F2933]">
              Catatan: {notes[confirmPayment.id]?.trim()}
            </p>
          </div>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(rejectPaymentTarget)}
        title="Tolak Referensi Pembayaran?"
        description={
          rejectPaymentTarget
            ? `Tolak referensi pembayaran untuk pengajuan ${rejectPaymentTarget.booking.publicReference}? Pemohon akan diminta mengirimkan referensi baru.`
            : ''
        }
        confirmLabel="Ya, Tolak Referensi"
        cancelLabel="Batal"
        variant="destructive"
        busy={Boolean(rejectPaymentTarget && busyId === rejectPaymentTarget.id)}
        onConfirm={confirmReject}
        onCancel={() => setRejectPaymentTarget(null)}
      />
    </section>
  );
}

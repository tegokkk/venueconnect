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
    <section aria-labelledby="payment-panel-title" className="space-y-4 rounded-xl border border-[#D8E0E5] bg-white p-5 shadow-xs sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="payment-panel-title" className="text-lg font-bold text-[#1F2933]">Verifikasi pembayaran</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-[#5F6B76]">Antrean menampilkan referensi transfer yang menunggu pemeriksaan. Bukti yang masuk sebelum tenggat menahan slot sampai keputusan verifier.</p>
        </div>
        <button type="button" onClick={() => { setLoading(true); setError(''); refresh(); }} disabled={loading} className="min-h-11 rounded-lg border border-[#D8E0E5] px-4 py-2 text-sm font-semibold text-[#1F2933] hover:bg-[#F6F8F7] disabled:opacity-50">Muat ulang</button>
      </header>
      {error && <p role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{error}</p>}
      {proofDownloadError && <p role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{proofDownloadError}</p>}
      {notice && <p role="status" className="rounded-lg border border-[#A7F3D0] bg-[#DCFCE7] p-3 text-sm text-[#166534]">{notice}</p>}
      {loading ? <p role="status" className="text-sm text-[#5F6B76]">Memuat antrean verifikasi…</p> : error ? null : payments.length === 0 ? (
        <p className="rounded-lg border border-[#D8E0E5] bg-[#F6F8F7] p-4 text-sm text-[#5F6B76]">Tidak ada pembayaran yang menunggu verifikasi.</p>
      ) : (
        <ul className="space-y-4">
          {payments.map((payment) => (
            <li key={payment.id} className="rounded-xl border border-[#D8E0E5] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#1F2933]">{payment.booking.publicReference} · {payment.booking.building.name}</h3>
                  <p className="mt-1 text-sm font-medium text-[#1F2933]">{formatAmount(payment.amount, payment.currency)}{payment.method ? ` · ${payment.method}` : ''}</p>
                  <p className="mt-1 text-xs text-[#5F6B76]">Dibuat {formatDateTime(payment.createdAt)} · Tenggat {payment.dueAt ? formatDateTime(payment.dueAt) : 'belum ditetapkan'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#854D0E]">{payment.verificationOverdue ? 'Pemeriksaan melewati tenggat' : 'Menunggu verifikasi'}</span>
                  {payment.booking?.id && (
                    <Link
                      href={`/admin/pengajuan/${payment.booking.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0E5] bg-white px-2.5 py-1 text-xs font-semibold text-[#1F2933] hover:bg-[#F6F8F7]"
                    >
                      <span>Lihat Detail Pengajuan</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
              {payment.reference && <p className="mt-3 break-all text-sm text-[#1F2933]">Referensi: {payment.reference}</p>}
              {payment.proof ? <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D8E0E5] bg-[#F6F8F7] p-3 text-sm text-[#1F2933]">
                <p className="min-w-0 break-all">Bukti privat: {payment.proof.fileName} · {Math.ceil(payment.proof.fileSize / 1024)} KB · diunggah {formatDateTime(payment.proof.uploadedAt)}</p>
                <button type="button" onClick={() => downloadProof(payment)} disabled={Boolean(proofDownloadingId) || busyId === payment.id} className="min-h-11 font-semibold text-[#245C4D] underline disabled:opacity-50">{proofDownloadingId === payment.id ? 'Mengunduh…' : 'Unduh bukti privat'}</button>
              </div> : <p className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/60 p-3 text-sm text-[#854D0E]">Bukti pembayaran belum diunggah. Cocokkan transfer dengan catatan resmi sebelum mengambil keputusan.</p>}
              <label className="mt-3 block text-sm font-medium text-[#1F2933]">Catatan keputusan (minimal 3 karakter untuk penolakan)
                <textarea rows={2} maxLength={2000} value={notes[payment.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [payment.id]: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E0E5] px-3 py-2 font-normal" />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busyId === payment.id || !(notes[payment.id]?.trim())} onClick={() => setConfirmPayment(payment)} className="min-h-11 rounded-lg bg-[#245C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173B32] disabled:opacity-50">{busyId === payment.id ? 'Memproses…' : 'Verifikasi dan konfirmasi booking'}</button>
                <button type="button" disabled={busyId === payment.id || (notes[payment.id]?.trim().length ?? 0) < 3} onClick={() => setRejectPaymentTarget(payment)} className="min-h-11 rounded-lg border border-[#FECACA] px-4 py-2 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50">Tolak referensi</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && pageMeta?.totalPages > 1 && <nav aria-label="Halaman antrean pembayaran" className="flex items-center justify-center gap-3">
        <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setError(''); setPage((current) => current - 1); }} className="min-h-11 rounded-lg border border-[#D8E0E5] px-3.5 text-sm font-semibold text-[#1F2933] disabled:opacity-50">Sebelumnya</button>
        <span className="text-sm text-[#5F6B76]">Halaman {pageMeta.page} dari {pageMeta.totalPages}</span>
        <button type="button" disabled={page >= pageMeta.totalPages} onClick={() => { setLoading(true); setError(''); setPage((current) => current + 1); }} className="min-h-11 rounded-lg border border-[#D8E0E5] px-3.5 text-sm font-semibold text-[#1F2933] disabled:opacity-50">Berikutnya</button>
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

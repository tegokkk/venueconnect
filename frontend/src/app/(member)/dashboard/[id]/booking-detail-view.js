'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Info, AlertCircle, CheckCircle2, FileText, Download } from 'lucide-react';
import {
  cancelBooking,
  completeAdminBooking,
  decideApproval,
  downloadPaymentProof,
  downloadStudentDocument,
  getAdminBookingDetail,
  getBookingDetail,
  getPaymentProofFileError,
  recordManualPayment,
  reviewAdminBooking,
  reviseStudentBooking,
  submitStudentBooking,
  uploadPaymentProof,
  uploadStudentDocument
} from '@/lib/api-client';
import { localDateTimeToIso } from '@/lib/formatters';
import { useSessionAvailability } from '@/hooks/use-session-availability';
import { formatBookingDate, getBookingNextStepCopy, getBookingStatusLabel } from '@/lib/booking-display';
import { formatCurrencyAmount } from '@/lib/currency-format';
import { getApiErrorState } from '@/lib/api-error-state';
import StatusBadge from '@/components/status-badge';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import ServiceInformation from '@/components/service-information';

function formatRateSnapshot(snapshot) {
  if (!snapshot?.amount) return null;
  const price = formatCurrencyAmount(snapshot.amount, snapshot.currency);
  if (!price) return null;
  const unit = { hour: 'jam', day: 'hari', event: 'acara' }[snapshot.unit] ?? snapshot.unit;
  return `${price}${unit ? ` / ${unit}` : ''}`;
}

function safeDownloadName(value, fallback) {
  const fileName = typeof value === 'string' ? value.split(/[\\/]/).pop() : '';
  return fileName?.replace(/[\x00-\x1f<>:"|?*]/g, '_') || fallback;
}

export default function BookingDetailView({ bookingId, adminMode = false, backHref = '/dashboard' }) {
  const [booking, setBooking] = useState(null);
  const capabilities = booking?.capabilities || {};
  const canVerify = Boolean(capabilities.canVerifyPayment);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [selectedPaymentProof, setSelectedPaymentProof] = useState(null);
  const [paymentProofError, setPaymentProofError] = useState('');
  const [paymentProofDownloadingId, setPaymentProofDownloadingId] = useState('');
  const paymentProofInputRef = useRef(null);
  const [reviewAction, setReviewAction] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [approvalDecision, setApprovalDecision] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [approvalPaymentDueAt, setApprovalPaymentDueAt] = useState('');
  const developmentActionsEnabled = useSessionAvailability();

  useEffect(() => {
    let cancelled = false;
    (adminMode ? getAdminBookingDetail(bookingId) : getBookingDetail(bookingId))
      .then((response) => {
        if (cancelled) return;
        if (!response.success || !response.data?.id) throw new Error('Respons detail pengajuan tidak valid.');
        setBooking(response.data);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminMode, bookingId, reloadKey]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setReloadKey((value) => value + 1);
  };

  const executeCancel = async () => {
    setCancelling(true);
    setActionError(null);
    setActionNotice('');
    try {
      await cancelBooking(bookingId, cancelReason.trim());
      setActionNotice('Pengajuan berhasil dibatalkan dan slot jadwal telah dilepas.');
      setCancelReason('');
      setConfirmCancelOpen(false);
      reload();
    } catch (requestError) {
      setActionError(requestError);
      setConfirmCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  const runAction = async (action, successMessage) => {
    setActionPending(true);
    setActionError(null);
    setActionNotice('');
    try {
      await action();
      setActionNotice(successMessage);
      reload();
    } catch (requestError) {
      setActionError(requestError);
    } finally {
      setActionPending(false);
    }
  };

  const handleDocumentUpload = (event) => {
    const file = event.target.files?.[0] ?? null;
    if (
      file &&
      (file.type !== 'application/pdf' ||
        !file.name.toLowerCase().endsWith('.pdf') ||
        file.size === 0 ||
        file.size > 5 * 1024 * 1024)
    ) {
      setSelectedDocument(null);
      setActionError(new Error('Pilih satu berkas PDF berukuran maksimal 5 MB.'));
      event.target.value = '';
      return;
    }
    setSelectedDocument(file);
    setActionError(null);
  };

  const handleDownload = async (document) => {
    setActionError(null);
    try {
      const blob = await downloadStudentDocument(bookingId, document.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = safeDownloadName(document.fileName, 'berkas-mahasiswa.pdf');
      window.document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setActionError(requestError);
    }
  };

  const handlePaymentProofSelection = (event) => {
    const file = event.target.files?.[0] ?? null;
    const validationError = getPaymentProofFileError(file);
    setSelectedPaymentProof(validationError ? null : file);
    setPaymentProofError(validationError ?? '');
    if (validationError) event.target.value = '';
  };

  const handlePaymentProofDownload = async (payment) => {
    setPaymentProofDownloadingId(payment.id);
    setActionError(null);
    try {
      const blob = await downloadPaymentProof(payment.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = safeDownloadName(payment.proof?.fileName, 'bukti-pembayaran');
      window.document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setActionError(requestError);
    } finally {
      setPaymentProofDownloadingId('');
    }
  };

  if (loading) {
    return (
      <p role="status" className="rounded-[20px] border border-[#E1E5E1] bg-white p-8 text-center text-sm text-[#626A6C]">
        Memuat detail pengajuan…
      </p>
    );
  }

  if (error) {
    const errorState = getApiErrorState(error, 'pengajuan');
    return (
      <section role="alert" className="rounded-[22px] border border-[#E1E5E1] bg-white p-8 text-center">
        <h1 className="mb-2 text-xl font-bold text-[#17191B]">{errorState.title}</h1>
        <p className="mb-5 text-sm text-[#626A6C]">{errorState.message}</p>
        {error.requestId && <p className="mb-4 font-mono text-xs text-[#626A6C]">Referensi dukungan: {error.requestId}</p>}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {errorState.canRetry && (
            <button
              type="button"
              onClick={reload}
              className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              Muat ulang
            </button>
          )}
          <Link
            href={adminMode ? '/admin' : backHref}
            className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
          >
            {adminMode ? 'Kembali ke Antrean Operator' : 'Kembali ke Pengajuan Saya'}
          </Link>
        </div>
      </section>
    );
  }

  const rate = booking.bookingType === 'RENTAL' ? formatRateSnapshot(booking.rateSnapshot) : null;
  const history = booking.statusHistory ?? [];
  const latestDecisionNote = [...history].reverse().find((item) => item.note)?.note || '';
  const nextStep = getBookingNextStepCopy(booking.status);
  const canCancel = !adminMode && ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'REVISION_REQUESTED'].includes(booking.status);
  const canEditStudentDocument =
    !adminMode && booking.applicantCategory === 'MAHASISWA' && ['DRAFT', 'REVISION_REQUESTED'].includes(booking.status);
  const pendingPayment = (booking.payments ?? []).some((payment) => payment.status === 'PENDING_VERIFICATION');

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href={adminMode ? '/admin' : backHref}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#17191B] hover:text-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{adminMode ? 'Kembali ke Antrean Operator' : 'Kembali ke Pengajuan Saya'}</span>
        </Link>
      </div>

      {adminMode && (
        <div role="note" className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4 text-sm text-[#17191B]">
          <strong>Mode Pemeriksaan Operator:</strong> Tindakan pemeriksaan berkas awal dan penerusan ke approver hanya dapat dieksekusi oleh akun dengan peran <strong>ADMIN Subbagian Rumah Tangga</strong>.
        </div>
      )}

      {/* Header Card */}
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Nomor Referensi Pengajuan</p>
          <p className="mt-1 font-mono text-sm font-bold tracking-tight text-[#245C4D] whitespace-nowrap">{booking.publicReference}</p>
          <h1 className="mt-2 text-2xl font-bold text-[#17191B] sm:text-3xl">{booking.eventName}</h1>
        </div>
        <StatusBadge status={booking.status} className="px-3.5 py-1.5 text-sm" />
      </header>

      {/* Next Step & Decision Reason Callout Banner */}
      <section
        aria-label="Langkah berikutnya"
        className={`rounded-[18px] border p-5 ${
          ['REVISION_REQUESTED', 'AWAITING_PAYMENT'].includes(booking.status)
            ? 'border-[#854D0E]/30 bg-[#FEF3C7] text-[#854D0E]'
            : booking.status === 'REJECTED'
            ? 'border-[#991B1B]/25 bg-[#FEE2E2] text-[#991B1B]'
            : booking.status === 'CONFIRMED'
            ? 'border-[#166534]/25 bg-[#DCFCE7] text-[#166534]'
            : 'border-[#E1E5E1] bg-[#F4F5F2] text-[#17191B]'
        }`}
      >
        <div className="flex items-start gap-3">
          <Info size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1.5">
            <h2 className="text-base font-bold">{nextStep.title}</h2>
            <p className="text-sm leading-relaxed">{nextStep.description}</p>
            {latestDecisionNote && (
              <div className="mt-3 rounded-[12px] bg-white/90 p-3 text-sm text-[#17191B]">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#626A6C]">
                  Catatan Terakhir Pemeriksa / Approver:
                </span>
                <p className="mt-1 whitespace-pre-line font-medium">{latestDecisionNote}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {actionNotice && (
        <div role="status" className="flex items-center gap-2.5 rounded-[16px] border border-[#166534]/25 bg-[#DCFCE7] p-4 text-sm font-medium text-[#166534]">
          <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
          <span>{actionNotice}</span>
        </div>
      )}

      {actionError && (
        <div role="alert" className="rounded-[16px] border border-[#991B1B]/25 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">
                {actionError.status === 400 ? actionError.message : getApiErrorState(actionError, 'pengajuan').message}
              </p>
              {actionError.requestId && <p className="mt-1 font-mono text-xs">Referensi: {actionError.requestId}</p>}
            </div>
          </div>
          {actionError.status === 409 && (
            <button
              type="button"
              onClick={reload}
              className="mt-3 inline-flex min-h-11 items-center rounded-full border border-[#991B1B]/30 bg-white px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              Muat status terbaru
            </button>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="booking-info" className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 id="booking-info" className="mb-5 text-lg font-bold text-[#17191B]">
            Rincian Kegiatan &amp; Ruang
          </h2>
          <dl className="space-y-4 text-sm">
            {adminMode && booking.requester && (
              <div className="rounded-xl border border-[#D9DFD9] bg-[#F8F9F7] p-3.5">
                <dt className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">
                  Identitas &amp; Kontak Pemohon
                </dt>
                <dd className="mt-1 space-y-0.5 text-[#17191B]">
                  <p className="font-bold">{booking.requester.name || 'Pemohon Terdaftar'}</p>
                  <p className="text-xs text-[#505759]">Email: {booking.requester.email || '-'}</p>
                  {booking.requester.phone && (
                    <p className="text-xs text-[#505759]">Telepon/WA: {booking.requester.phone}</p>
                  )}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Gedung</dt>
              <dd className="mt-1 font-semibold text-[#17191B]">
                {booking.building?.name ?? 'Informasi gedung tidak tersedia'}
                {booking.building?.capacity != null ? ` (Kapasitas maks. ${booking.building.capacity} orang)` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Jenis Pengajuan</dt>
              <dd className="mt-1 font-semibold text-[#17191B]">
                {booking.bookingType === 'RENTAL' ? 'Penyewaan luar kampus' : 'Peminjaman civitas Polinela'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Kategori Pemohon</dt>
              <dd className="mt-1 font-semibold text-[#17191B]">
                {{
                  MAHASISWA: 'Mahasiswa Polinela',
                  DOSEN_PEGAWAI: 'Dosen / pegawai Polinela',
                  UMUM: 'Luar kampus'
                }[booking.applicantCategory] ?? 'Belum tersedia'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Waktu Mulai (WIB)</dt>
              <dd className="mt-1 font-mono font-semibold text-[#17191B]">{formatBookingDate(booking.startsAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Waktu Selesai (WIB)</dt>
              <dd className="mt-1 font-mono font-semibold text-[#17191B]">{formatBookingDate(booking.endsAt)}</dd>
            </div>
            {adminMode && booking.scheduleConflicts && (
              <div
                className={`rounded-xl border p-3.5 ${
                  booking.scheduleConflicts.hasConflict
                    ? 'border-[#F2C9C4] bg-[#FDECEB]/65 text-[#991B1B]'
                    : 'border-[#B9DEC9] bg-[#E8F6EE]/65 text-[#166534]'
                }`}
              >
                <dt className="text-xs font-bold uppercase tracking-wider">
                  Pemeriksaan Konflik Jadwal Gedung
                </dt>
                <dd className="mt-1 text-xs leading-relaxed">
                  {booking.scheduleConflicts.hasConflict ? (
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Perhatian: Terdapat irisan waktu dengan agenda/blokir lain pada gedung ini:
                      </p>
                      {(booking.scheduleConflicts.overlappingBookings || []).map((ob) => (
                        <p key={ob.id}>
                          • Pengajuan <strong>{ob.publicReference}</strong> ({ob.eventName}) — Status: {ob.status}
                        </p>
                      ))}
                      {(booking.scheduleConflicts.overlappingBlocks || []).map((blk) => (
                        <p key={blk.id}>
                          • Blokir Gedung: <strong>{blk.reason}</strong>
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="font-semibold">
                      Slot jadwal tersedia dan tidak bertabrakan dengan pengajuan aktif atau blokir gedung lainnya.
                    </p>
                  )}
                </dd>
              </div>
            )}
            {booking.attendeeCount != null && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Jumlah Peserta</dt>
                <dd className="mt-1 font-semibold text-[#17191B]">{booking.attendeeCount} orang</dd>
              </div>
            )}
            {booking.eventDescription && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Deskripsi Kegiatan</dt>
                <dd className="mt-1 whitespace-pre-line leading-relaxed text-[#17191B]">{booking.eventDescription}</dd>
              </div>
            )}
            {booking.requestedFacilities?.length > 0 && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Fasilitas Diminta</dt>
                <dd className="mt-1 font-semibold text-[#17191B]">
                  {booking.requestedFacilities.map((facility) => facility.name).join(', ')}
                </dd>
              </div>
            )}
            {rate && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Snapshot Tarif Pengajuan</dt>
                <dd className="mt-1 font-semibold text-[#245C4D]">{rate}</dd>
              </div>
            )}
            {booking.paymentDueAt && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Batas Waktu Pembayaran</dt>
                <dd className="mt-1 font-mono font-semibold text-[#854D0E]">{formatBookingDate(booking.paymentDueAt)}</dd>
              </div>
            )}
          </dl>
        </section>

        <section aria-labelledby="booking-timeline" className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 id="booking-timeline" className="mb-5 text-lg font-bold text-[#17191B]">
            Riwayat Status &amp; Keputusan
          </h2>
          {history.length ? (
            <ol className="space-y-5">
              {history.map((entry, index) => (
                <li key={`${entry.createdAt}-${index}`} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${
                      index === history.length - 1 ? 'bg-[#17191B] ring-4 ring-[#E1E5E1]' : 'bg-[#E1E5E1]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#17191B]">{getBookingStatusLabel(entry.toStatus)}</p>
                    <p className="mt-0.5 font-mono text-xs text-[#626A6C]">{formatBookingDate(entry.createdAt)}</p>
                    {entry.note && (
                      <p className="mt-1.5 whitespace-pre-line rounded-[12px] border border-[#E1E5E1] bg-[#F4F5F2] p-2.5 text-sm text-[#17191B]">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-[#626A6C]">Riwayat perubahan status belum tersedia.</p>
          )}
        </section>
      </div>

      {/* Student Documents Section */}
      {(booking.documents?.length > 0 || canEditStudentDocument) && (
        <section aria-labelledby="booking-documents" className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 id="booking-documents" className="text-lg font-bold text-[#17191B]">
            Berkas Surat Permohonan / Proposal (PDF)
          </h2>
          {booking.documents?.length ? (
            <ul className="mt-3 space-y-2">
              {booking.documents.map((document) => (
                <li
                  key={document.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2] p-3.5 text-sm"
                >
                  <span className="flex items-center gap-2 break-all font-medium text-[#17191B]">
                    <FileText size={16} className="shrink-0 text-[#245C4D]" aria-hidden="true" />
                    <span>
                      {document.fileName} · {Math.ceil(document.fileSize / 1024)} KB
                    </span>
                  </span>
                  {developmentActionsEnabled && (!adminMode || capabilities.canReadDocuments) && (
                    <button
                      type="button"
                      onClick={() => handleDownload(document)}
                      disabled={actionPending}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>Unduh Berkas</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-[#626A6C]">Berkas PDF belum diunggah.</p>
          )}

          {canEditStudentDocument && (
            <div className="mt-4 space-y-3 border-t border-[#E1E5E1] pt-4">
              <label htmlFor="booking-document" className="block text-sm font-semibold text-[#17191B]">
                {booking.documents?.length ? 'Ganti' : 'Unggah'} berkas PDF (Maksimal 5 MB)
              </label>
              <input
                id="booking-document"
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleDocumentUpload}
                className="block w-full text-sm text-[#17191B] file:mr-3 file:min-h-10 file:rounded-full file:border file:border-[#E1E5E1] file:bg-[#F4F5F2] file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-[#17191B] hover:file:bg-[#E8F2EE]"
              />
              <button
                type="button"
                onClick={() =>
                  runAction(async () => {
                    await uploadStudentDocument(bookingId, selectedDocument);
                    setSelectedDocument(null);
                  }, 'Berkas PDF berhasil disimpan.')
                }
                disabled={!selectedDocument || actionPending}
                className="inline-flex min-h-11 items-center rounded-full border border-[#17191B] bg-white px-5 py-2 text-sm font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
              >
                {actionPending ? 'Memproses…' : 'Simpan Berkas PDF'}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Submit Student Draft */}
      {!adminMode && booking.applicantCategory === 'MAHASISWA' && booking.status === 'DRAFT' && (
        <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 className="text-lg font-bold text-[#17191B]">Kirim Draf Pengajuan Mahasiswa</h2>
          <p className="mt-1.5 text-sm text-[#626A6C]">
            Pastikan satu berkas PDF proposal telah tersimpan di atas sebelum mengirim pengajuan ke antrean pemeriksaan.
          </p>
          <button
            type="button"
            onClick={() => runAction(() => submitStudentBooking(bookingId), 'Pengajuan berhasil dikirim untuk diperiksa.')}
            disabled={booking.documents?.length !== 1 || actionPending}
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
          >
            Kirim Pengajuan Sekarang
          </button>
        </section>
      )}

      {/* Submit Student Revision */}
      {!adminMode &&
        developmentActionsEnabled &&
        booking.applicantCategory === 'MAHASISWA' &&
        booking.status === 'REVISION_REQUESTED' && (
          <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
            <h2 className="text-lg font-bold text-[#17191B]">Kirim Perbaikan Pengajuan</h2>
            <p className="mt-1.5 text-sm text-[#626A6C]">
              Unggah berkas pengganti di bagian Berkas bila diminta, tambahkan catatan penjelasan, lalu kirim ulang pengajuan Anda.
            </p>
            <label htmlFor="revision-note" className="mt-4 block text-sm font-semibold text-[#17191B]">
              Catatan Perbaikan untuk Pemeriksa (Opsional)
            </label>
            <textarea
              id="revision-note"
              value={revisionNote}
              onChange={(event) => setRevisionNote(event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="Contoh: Surat pengantar yang telah ditandatangani Wakil Dekan sudah diunggah ulang."
              className="mt-1.5 w-full rounded-[12px] border border-[#E1E5E1] px-3.5 py-2.5 text-sm text-[#17191B]"
            />
            <button
              type="button"
              onClick={() =>
                runAction(() => reviseStudentBooking(bookingId, { note: revisionNote.trim() }), 'Perbaikan pengajuan berhasil dikirim ulang.')
              }
              disabled={booking.documents?.length !== 1 || actionPending}
              className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
            >
              Kirim Ulang Pengajuan
            </button>
          </section>
        )}

      {/* Rental Payment Section */}
      {!adminMode &&
        booking.bookingType === 'RENTAL' &&
        (booking.status === 'AWAITING_PAYMENT' || (booking.payments?.length ?? 0) > 0) && (
          <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
            <h2 className="text-lg font-bold text-[#17191B]">Pembayaran Sewa</h2>
            <div className="mt-4"><ServiceInformation paymentOnly /></div>
            <p className="mt-1.5 text-sm text-[#626A6C]">
              {booking.status === 'AWAITING_PAYMENT'
                ? 'Catat nomor referensi pembayaran setelah Anda menyelesaikan transfer sesuai instruksi resmi pengelola, lalu unggah bukti bayar untuk diperiksa VERIFIER.'
                : 'Riwayat pencatatan referensi dan bukti pembayaran untuk pengajuan sewa ini.'}
            </p>
            {(booking.payments ?? []).map((payment) => (
              <div key={payment.id} className="mt-4 rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2] p-4 text-sm text-[#17191B]">
                <p className="break-all font-medium">
                  Referensi: <span className="font-mono font-bold">{payment.reference}</span> ·{' '}
                  <span className="font-semibold">
                    {payment.status === 'FAILED'
                      ? 'Ditolak'
                      : payment.status === 'VERIFIED'
                      ? 'Terverifikasi'
                      : 'Menunggu verifikasi'}
                  </span>
                  {payment.reviewNote ? ` · Catatan: ${payment.reviewNote}` : ''}
                </p>
                <div className="mt-3 border-t border-[#E1E5E1] pt-3">
                  {payment.proof ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 break-all text-xs text-[#626A6C]">
                        Bukti terunggah: <strong className="text-[#17191B]">{payment.proof.fileName}</strong> ·{' '}
                        {Math.ceil(payment.proof.fileSize / 1024)} KB · {formatBookingDate(payment.proof.uploadedAt)}
                      </p>
                      {developmentActionsEnabled && (
                        <button
                          type="button"
                          onClick={() => handlePaymentProofDownload(payment)}
                          disabled={Boolean(paymentProofDownloadingId) || actionPending}
                          className="inline-flex min-h-10 items-center rounded-full border border-[#E1E5E1] bg-white px-4 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
                        >
                          {paymentProofDownloadingId === payment.id ? 'Mengunduh…' : 'Unduh Bukti Pembayaran'}
                        </button>
                      )}
                    </div>
                  ) : (
                    payment.status === 'PENDING_VERIFICATION' && (
                      <p className="text-xs font-medium text-[#854D0E]">
                        Bukti berkas pembayaran belum diunggah. Unggah berkas PDF/JPG/PNG di bawah untuk mempercepat verifikasi.
                      </p>
                    )
                  )}

                  {developmentActionsEnabled &&
                    booking.status === 'AWAITING_PAYMENT' &&
                    payment.status === 'PENDING_VERIFICATION' && (
                      <div className="mt-3 space-y-2.5">
                        <label htmlFor={`payment-proof-${payment.id}`} className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                          {payment.proof ? 'Ganti' : 'Unggah'} Bukti Pembayaran (PDF, JPG, atau PNG; Maks. 5 MB)
                        </label>
                        <input
                          ref={paymentProofInputRef}
                          id={`payment-proof-${payment.id}`}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          onChange={handlePaymentProofSelection}
                          aria-invalid={Boolean(paymentProofError)}
                          aria-describedby={paymentProofError ? `payment-proof-error-${payment.id}` : undefined}
                          className="block w-full text-sm text-[#17191B] file:mr-3 file:min-h-10 file:rounded-full file:border file:border-[#E1E5E1] file:bg-white file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-[#17191B]"
                        />
                        {paymentProofError && (
                          <p id={`payment-proof-error-${payment.id}`} role="alert" className="text-xs font-medium text-[#991B1B]">
                            {paymentProofError}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            runAction(async () => {
                              await uploadPaymentProof(payment.id, selectedPaymentProof);
                              setSelectedPaymentProof(null);
                              setPaymentProofError('');
                              if (paymentProofInputRef.current) paymentProofInputRef.current.value = '';
                            }, 'Bukti pembayaran berhasil disimpan untuk diperiksa petugas verifikasi.')
                          }
                          disabled={!selectedPaymentProof || actionPending}
                          className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2F3336] disabled:opacity-50"
                        >
                          {actionPending ? 'Memproses…' : payment.proof ? 'Simpan Bukti Pengganti' : 'Simpan Bukti Pembayaran'}
                        </button>
                      </div>
                    )}
                </div>
              </div>
            ))}

            {developmentActionsEnabled && booking.status === 'AWAITING_PAYMENT' && !pendingPayment && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  runAction(async () => {
                    await recordManualPayment(bookingId, paymentReference.trim());
                    setPaymentReference('');
                  }, 'Referensi pembayaran tercatat. Silakan unggah berkas bukti pembayaran.');
                }}
                className="mt-4 flex flex-wrap items-end gap-3"
              >
                <label htmlFor="payment-reference" className="block flex-1 text-sm font-semibold text-[#17191B]">
                  Nomor Referensi Transfer / Bukti Bayar
                  <input
                    id="payment-reference"
                    value={paymentReference}
                    onChange={(event) => setPaymentReference(event.target.value)}
                    minLength={3}
                    maxLength={100}
                    required
                    placeholder="Contoh: TRX-20261104-001"
                    className="mt-1.5 block min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={actionPending || paymentReference.trim().length < 3}
                  className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
                >
                  Catat Referensi
                </button>
              </form>
            )}
          </section>
        )}

      {/* Admin View of Rental Payments & Handover Status */}
      {adminMode && booking.bookingType === 'RENTAL' && (
        <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#17191B]">Informasi Tarif &amp; Pembayaran Penyewaan</h2>
              <p className="mt-0.5 text-sm text-[#626A6C]">
                Status tagihan dan bukti pembayaran yang diunggah oleh pemohon sewa.
              </p>
            </div>
            {canVerify && (
              <Link
                href="/admin/pembayaran"
                className="rounded-xl border border-[#D9DFD9] bg-[#F4F5F2] px-3.5 py-2 text-xs font-semibold text-[#17191B] hover:bg-white"
              >
                Buka Antrean Verifikasi Bayar
              </Link>
            )}
          </div>

          {(booking.payments ?? []).length === 0 ? (
            <p className="mt-3 rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-4 text-sm text-[#626A6C]">
              Belum ada catatan pembayaran yang diajukan oleh pemohon.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {booking.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#17191B]">
                      Referensi: <span className="font-mono">{payment.reference || 'Belum diisi'}</span> ·{' '}
                      <span>
                        {payment.status === 'VERIFIED'
                          ? 'Lunas Terverifikasi'
                          : payment.status === 'PENDING_VERIFICATION'
                            ? 'Menunggu Verifikasi Petugas'
                            : payment.status === 'FAILED'
                              ? 'Bukti Ditolak'
                              : 'Belum Dibayar'}
                      </span>
                    </p>
                    {payment.proof && capabilities.canReadPaymentProof && (
                      <button
                        type="button"
                        onClick={() => handlePaymentProofDownload(payment)}
                        disabled={Boolean(paymentProofDownloadingId) || actionPending}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#D9DFD9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE]"
                      >
                        <Download size={13} />
                        <span>
                          {paymentProofDownloadingId === payment.id ? 'Mengunduh…' : 'Unduh Bukti Bayar'}
                        </span>
                      </button>
                    )}
                  </div>
                  {payment.reviewNote && (
                    <p className="mt-1.5 text-xs text-[#505759]">Catatan verifikator: {payment.reviewNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Admin View of Approval Decision when status === AWAITING_APPROVAL */}
      {adminMode && capabilities.canApprove && developmentActionsEnabled && (
        <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 className="text-lg font-bold text-[#17191B]">Keputusan Persetujuan Akhir (APPROVER / ADMIN)</h2>
          <p className="mt-1 text-sm text-[#626A6C]">
            Tentukan persetujuan atau penolakan untuk pengajuan yang telah selesai ditinjau ini.
          </p>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="approval-decision" className="block text-sm font-semibold text-[#17191B]">
                Keputusan
              </label>
              <select
                id="approval-decision"
                value={approvalDecision}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setApprovalDecision(nextVal);
                  if (nextVal === 'APPROVE' && booking.bookingType === 'RENTAL' && !approvalPaymentDueAt) {
                    const defaultDue = new Date(Date.now() + 24 * 60 * 60 * 1000);
                    const pad = (n) => String(n).padStart(2, '0');
                    const localStr = `${defaultDue.getFullYear()}-${pad(defaultDue.getMonth() + 1)}-${pad(defaultDue.getDate())}T${pad(defaultDue.getHours())}:${pad(defaultDue.getMinutes())}`;
                    setApprovalPaymentDueAt(localStr);
                  }
                }}
                className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B]"
              >
                <option value="">Pilih keputusan persetujuan</option>
                <option value="APPROVE">
                  Setujui Pengajuan ({booking.bookingType === 'RENTAL' ? 'Terbitkan Tagihan Sewa' : 'Konfirmasi Peminjaman'})
                </option>
                <option value="REJECT">Tolak Pengajuan</option>
              </select>
            </div>

            {booking.bookingType === 'RENTAL' && approvalDecision === 'APPROVE' && (
              <div>
                <label htmlFor="approval-payment-due" className="block text-sm font-semibold text-[#17191B]">
                  Batas Waktu Pembayaran Sewa (WIB — Wajib diisi untuk penyewaan)
                </label>
                <input
                  id="approval-payment-due"
                  type="datetime-local"
                  required
                  value={approvalPaymentDueAt}
                  onChange={(e) => setApprovalPaymentDueAt(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B]"
                />
                <p className="mt-1 text-xs text-[#626A6C]">
                  Harus berada di masa depan dan sebelum waktu mulai kegiatan ({formatBookingDate(booking.startsAt)}).
                </p>
              </div>
            )}

            <div>
              <label htmlFor="approval-note" className="block text-sm font-semibold text-[#17191B]">
                Catatan Keputusan {approvalDecision === 'REJECT' ? '(Wajib diisi minimal 3 karakter)' : '(Opsional)'}
              </label>
              <textarea
                id="approval-note"
                rows={3}
                maxLength={2000}
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                placeholder="Tuliskan catatan persetujuan atau alasan penolakan..."
                className="mt-1.5 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2.5 text-sm text-[#17191B]"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                runAction(async () => {
                  let dueIso;
                  if (booking.bookingType === 'RENTAL' && approvalDecision === 'APPROVE') {
                    dueIso = localDateTimeToIso(approvalPaymentDueAt);
                    if (!dueIso) {
                      throw new Error('Batas waktu pembayaran sewa wajib diisi dengan format tanggal yang valid.');
                    }
                  }
                  await decideApproval(bookingId, approvalDecision, approvalNote.trim(), dueIso);
                  setApprovalDecision('');
                  setApprovalNote('');
                  setApprovalPaymentDueAt('');
                }, 'Keputusan persetujuan berhasil disimpan.')
              }
              disabled={
                !approvalDecision ||
                (approvalDecision === 'APPROVE' && booking.bookingType === 'RENTAL' && !approvalPaymentDueAt) ||
                (approvalDecision === 'REJECT' && approvalNote.trim().length < 3) ||
                actionPending
              }
              className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#245C4D] disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
            >
              Simpan Keputusan Persetujuan
            </button>
          </div>
        </section>
      )}

      {/* Admin View of Handover & Completion when CONFIRMED or COMPLETED */}
      {adminMode && ['CONFIRMED', 'COMPLETED'].includes(booking.status) && (
        <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#17191B]">Status Penyerahan, Pengembalian &amp; Penyelesaian</h2>
              <p className="mt-0.5 text-sm text-[#626A6C]">
                Catatan serah-terima kunci oleh petugas gedung serta penutupan transaksi.
              </p>
            </div>
            {capabilities.canViewUsage && <Link
              href="/admin/handover"
              className="rounded-xl border border-[#D9DFD9] bg-[#F4F5F2] px-3.5 py-2 text-xs font-semibold text-[#17191B] hover:bg-white"
            >
              Buka Halaman Serah-Terima Kunci
            </Link>}
          </div>

          <div className="mt-3 rounded-xl border border-[#E1E5E1] bg-[#F8F9F7] p-4 text-sm text-[#17191B]">
            {booking.usageHandover ? (
              <div className="space-y-1.5">
                <p className="font-semibold">
                  Penyerahan Kunci (Check-in):{' '}
                  <span className="font-mono">{formatBookingDate(booking.usageHandover.keyGivenAt)}</span>
                </p>
                <p className="font-semibold">
                  Pengembalian Kunci (Check-out):{' '}
                  <span className="font-mono">
                    {booking.usageHandover.keyReturnedAt
                      ? formatBookingDate(booking.usageHandover.keyReturnedAt)
                      : 'Belum dikembalikan (Sedang digunakan)'}
                  </span>
                </p>
                {booking.usageHandover.conditionBefore && (
                  <p className="text-xs text-[#505759]">Kondisi awal: {booking.usageHandover.conditionBefore}</p>
                )}
                {booking.usageHandover.conditionAfter && (
                  <p className="text-xs text-[#505759]">Kondisi akhir: {booking.usageHandover.conditionAfter}</p>
                )}
                {booking.usageHandover.notes && (
                  <p className="text-xs text-[#505759]">Catatan petugas: {booking.usageHandover.notes}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#626A6C]">
                Belum ada catatan penyerahan kunci dari petugas gedung.
              </p>
            )}
          </div>

          {capabilities.canComplete && (
            <div className="mt-4">
              <button
                type="button"
                disabled={actionPending}
                onClick={() =>
                  runAction(
                    () => completeAdminBooking(bookingId),
                    'Penggunaan gedung berhasil ditandai Selesai (COMPLETED).'
                  )
                }
                className="inline-flex min-h-11 items-center rounded-full bg-[#245C4D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173B32] disabled:opacity-50"
              >
                Tandai Penggunaan Selesai (COMPLETED)
              </button>
            </div>
          )}
        </section>
      )}

      {/* Admin Review Section */}
      {adminMode && capabilities.canReview && developmentActionsEnabled && (
        <section className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 className="text-lg font-bold text-[#17191B]">Keputusan Pemeriksaan Pengelola (ADMIN)</h2>
          <p className="mt-1 text-sm text-[#626A6C]">
            Pilih tindakan pemeriksaan untuk melanjutkan alur pengajuan ini.
          </p>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="review-action" className="block text-sm font-semibold text-[#17191B]">
                Tindakan Pemeriksaan
              </label>
              <select
                id="review-action"
                value={reviewAction}
                onChange={(event) => setReviewAction(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B]"
              >
                <option value="">Pilih tindakan</option>
                {booking.status === 'SUBMITTED' && <option value="START_REVIEW">Mulai pemeriksaan berkas</option>}
                {booking.status === 'UNDER_REVIEW' && booking.applicantCategory === 'MAHASISWA' && (
                  <option value="REQUEST_REVISION">Minta perbaikan berkas mahasiswa</option>
                )}
                {booking.status === 'UNDER_REVIEW' && booking.applicantCategory === 'MAHASISWA' && (
                  <option value="CONFIRM_STUDENT">Setujui &amp; konfirmasi peminjaman mahasiswa</option>
                )}
                {booking.status === 'UNDER_REVIEW' && booking.applicantCategory !== 'MAHASISWA' && (
                  <option value="FORWARD">Teruskan ke Approver</option>
                )}
                {['SUBMITTED', 'UNDER_REVIEW'].includes(booking.status) && <option value="REJECT">Tolak pengajuan</option>}
              </select>
            </div>

            <div>
              <label htmlFor="review-note" className="block text-sm font-semibold text-[#17191B]">
                Catatan Pemeriksaan {['REQUEST_REVISION', 'REJECT'].includes(reviewAction) ? '(Wajib diisi minimal 3 karakter)' : '(Opsional)'}
              </label>
              <textarea
                id="review-note"
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                maxLength={2000}
                rows={3}
                placeholder="Tuliskan alasan revisi, catatan penerusan, atau alasan penolakan..."
                className="mt-1.5 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2.5 text-sm text-[#17191B]"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                runAction(async () => {
                  await reviewAdminBooking(bookingId, reviewAction, reviewNote.trim());
                  setReviewAction('');
                  setReviewNote('');
                }, 'Keputusan pemeriksaan berhasil disimpan.')
              }
              disabled={
                !reviewAction ||
                (['REQUEST_REVISION', 'REJECT'].includes(reviewAction) && reviewNote.trim().length < 3) ||
                actionPending
              }
              className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
            >
              Simpan Keputusan Pemeriksaan
            </button>
          </div>
        </section>
      )}

      {/* Applicant Cancel Section (Uses accessible ConfirmDialog instead of window.confirm) */}
      {canCancel && (
        <section aria-labelledby="requester-actions" className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
          <h2 id="requester-actions" className="text-lg font-bold text-[#17191B]">
            Pembatalan Pengajuan
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[#626A6C]">
            Pengajuan dapat dibatalkan selama belum masuk ke tahap persetujuan akhir atau pembayaran.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setConfirmCancelOpen(true);
            }}
            className="mt-4 space-y-3"
          >
            <label htmlFor="cancellation-reason" className="block text-sm font-semibold text-[#17191B]">
              Alasan pembatalan (opsional)
              <textarea
                id="cancellation-reason"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Contoh: Jadwal kegiatan diundur oleh panitia."
                className="mt-1.5 block w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm font-normal text-[#17191B]"
              />
            </label>
            <button
              type="submit"
              disabled={cancelling}
              className="inline-flex min-h-11 items-center rounded-full border border-[#991B1B]/30 bg-white px-5 py-2.5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cancelling ? 'Membatalkan…' : 'Batalkan Pengajuan Ini'}
            </button>
          </form>

          <ConfirmDialog
            open={confirmCancelOpen}
            title="Batalkan pengajuan penggunaan gedung?"
            description={`Pengajuan "${booking.eventName}" (${booking.publicReference}) akan dibatalkan secara permanen dan slot waktu akan dilepas kembali.`}
            confirmLabel="Ya, batalkan pengajuan"
            cancelLabel="Kembali"
            variant="destructive"
            busy={cancelling}
            onConfirm={executeCancel}
            onCancel={() => setConfirmCancelOpen(false)}
          />
        </section>
      )}
    </div>
  );
}

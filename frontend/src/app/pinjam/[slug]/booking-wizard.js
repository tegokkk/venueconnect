'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  Calendar,
  CheckCircle2,
  UploadCloud,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Building2,
  Users,
  Check,
  FileCheck,
  X
} from 'lucide-react';
import { formatDateTime, localDateTimeToIso } from '@/lib/formatters';
import { formatCurrencyAmount } from '@/lib/currency-format';
import { createBooking, getRentalQuote, submitStudentBooking, uploadStudentDocument } from '@/lib/api-client';
import { getApiErrorState } from '@/lib/api-error-state';
import { useSessionAvailability } from '@/hooks/use-session-availability';

const applicantTypes = [
  { value: 'MAHASISWA', label: 'Mahasiswa Polinela', desc: 'Wajib mengunggah surat permohonan / proposal PDF' },
  { value: 'DOSEN_PEGAWAI', label: 'Dosen / Pegawai Polinela', desc: 'Kegiatan akademik, dinas, atau unit kerja internal' },
  { value: 'UMUM', label: 'Luar Kampus (Sewa)', desc: 'Instansi eksternal, mitra, atau masyarakat umum' }
];

export default function BookingWizard({ building, purpose, initialDate }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [applicantType, setApplicantType] = useState(purpose === 'rental' ? 'UMUM' : 'MAHASISWA');
  const [documentName, setDocumentName] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [draftId, setDraftId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [requestedFacilityIds, setRequestedFacilityIds] = useState([]);
  const [quoteState, setQuoteState] = useState({ key: '', rate: null });
  const requestAttemptRef = useRef(null);
  const [confirmedDetails, setConfirmedDetails] = useState(false);
  const [form, setForm] = useState({
    eventName: '',
    eventDescription: '',
    startsAt: initialDate ? `${initialDate}T08:00` : '',
    endsAt: initialDate ? `${initialDate}T17:00` : '',
    attendeeCount: ''
  });
  const [error, setError] = useState('');
  const [conflictStatus, setConflictStatus] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const stepHeadingRef = useRef(null);
  const initialStepRef = useRef(true);
  const fileInputRef = useRef(null);

  const sessionAvailable = useSessionAvailability();
  const quoteKey = `${form.startsAt}|${form.endsAt}`;
  const rentalRate = quoteState.key === quoteKey ? quoteState.rate : null;
  const quoteStart = localDateTimeToIso(form.startsAt);
  const quoteEnd = localDateTimeToIso(form.endsAt);
  const quoteLoading =
    purpose === 'rental' &&
    Boolean(quoteStart && quoteEnd) &&
    Date.parse(quoteEnd) > Date.parse(quoteStart) &&
    quoteState.key !== quoteKey;
  const canSubmitForPurpose = purpose === 'loan' || Boolean(rentalRate);

  useEffect(() => {
    if (purpose !== 'rental') return;
    const startsAt = localDateTimeToIso(form.startsAt);
    const endsAt = localDateTimeToIso(form.endsAt);
    if (!startsAt || !endsAt || Date.parse(startsAt) <= Date.now() || Date.parse(endsAt) <= Date.parse(startsAt)) {
      const timer = setTimeout(() => setQuoteState({ key: quoteKey, rate: null }), 0);
      return () => clearTimeout(timer);
    }
    const controller = new AbortController();
    getRentalQuote(building.id, startsAt, endsAt, { signal: controller.signal })
      .then((rate) => {
        if (!controller.signal.aborted) setQuoteState({ key: quoteKey, rate });
      })
      .catch(() => {
        if (!controller.signal.aborted) setQuoteState({ key: quoteKey, rate: null });
      });
    return () => controller.abort();
  }, [building.id, purpose, form.startsAt, form.endsAt, quoteKey]);

  useEffect(() => {
    if (initialStepRef.current) {
      initialStepRef.current = false;
      return;
    }
    stepHeadingRef.current?.focus();
  }, [step]);

  const handleSubmit = async () => {
    if (!confirmedDetails || submitting || !sessionAvailable || !canSubmitForPurpose) return;
    if (applicantType === 'MAHASISWA' && !documentFile) {
      setError('Pilih berkas PDF proposal mahasiswa sebelum mengirim pengajuan.');
      return;
    }
    setSubmitting(true);
    setError('');
    setConflictStatus(null);
    try {
      const bookingPayload = {
        buildingId: building.id,
        bookingType: applicantType === 'UMUM' ? 'RENTAL' : 'INTERNAL',
        applicantCategory: applicantType,
        eventName: form.eventName.trim(),
        eventDescription: form.eventDescription.trim(),
        startsAt: localDateTimeToIso(form.startsAt),
        endsAt: localDateTimeToIso(form.endsAt),
        requestedFacilityIds,
        ...(rentalRate
          ? {
              rateConfirmation: {
                id: rentalRate.id,
                amount: rentalRate.amount,
                updatedAt: rentalRate.updatedAt
              }
            }
          : {}),
        ...(form.attendeeCount ? { attendeeCount: Number(form.attendeeCount) } : {})
      };
      const fingerprint = JSON.stringify(bookingPayload);
      if (requestAttemptRef.current?.fingerprint !== fingerprint) {
        requestAttemptRef.current = { fingerprint, key: crypto.randomUUID() };
      }
      const response = draftId
        ? { data: { id: draftId } }
        : await createBooking({ ...bookingPayload, requestKey: requestAttemptRef.current.key });
      const id = response.data?.id;
      if (!id) throw new Error('Respons pembuatan pengajuan tidak valid.');
      if (applicantType === 'MAHASISWA') {
        setDraftId(id);
        await uploadStudentDocument(id, documentFile);
        await submitStudentBooking(id);
      }
      router.push(`/akun/pengajuan/${encodeURIComponent(id)}/konfirmasi`);
    } catch (requestError) {
      const state = getApiErrorState(requestError, 'pengajuan');
      if (requestError.status === 409 || requestError.status === 410) {
        setConflictStatus(requestError.status);
        setError(`${state.message} Silakan pilih waktu lain atau periksa kalender jadwal tanpa kehilangan isian Anda.`);
      } else if (requestError.status === 401 || requestError.status === 403 || requestError.status === 429) {
        setError(state.message);
      } else {
        setError(requestError.message || 'Pengajuan belum berhasil dikirim.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [event.target.name]: '' }));
    setError('');
    setConflictStatus(null);
  };

  const continueFromApplicant = () => {
    if (applicantType === 'MAHASISWA' && !documentName) {
      setError('Berkas PDF proposal / surat permohonan wajib dipilih untuk pengajuan mahasiswa.');
      fileInputRef.current?.focus();
      return;
    }
    setError('');
    setStep(2);
  };

  const continueFromEvent = () => {
    const nextErrors = {};
    if (form.eventName.trim().length < 3 || form.eventName.length > 100) {
      nextErrors.eventName = 'Nama kegiatan harus berisi 3 sampai 100 karakter.';
    }
    if (form.eventDescription.length > 2000) {
      nextErrors.eventDescription = 'Deskripsi kegiatan maksimal 2.000 karakter.';
    }
    const startsAtIso = localDateTimeToIso(form.startsAt);
    const endsAtIso = localDateTimeToIso(form.endsAt);
    const startsAt = startsAtIso ? Date.parse(startsAtIso) : NaN;
    const endsAt = endsAtIso ? Date.parse(endsAtIso) : NaN;
    if (!Number.isFinite(startsAt) || startsAt <= Date.now()) {
      nextErrors.startsAt = 'Pilih waktu mulai yang valid dan belum lewat.';
    }
    if (!Number.isFinite(endsAt) || !Number.isFinite(startsAt) || endsAt <= startsAt) {
      nextErrors.endsAt = 'Waktu selesai harus setelah waktu mulai.';
    }
    if (form.attendeeCount && (!Number.isInteger(Number(form.attendeeCount)) || Number(form.attendeeCount) < 1)) {
      nextErrors.attendeeCount = 'Jumlah peserta harus berupa bilangan bulat positif.';
    } else if (form.attendeeCount && building.capacity != null && Number(form.attendeeCount) > building.capacity) {
      nextErrors.attendeeCount = `Jumlah peserta melebihi kapasitas tercatat (${building.capacity} orang).`;
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setError('Periksa kembali isian yang ditandai merah di bawah.');
      document.getElementById(Object.keys(nextErrors)[0])?.focus();
      return;
    }
    setError('');
    setStep(3);
  };

  const handleFileChange = (file) => {
    if (
      !file ||
      file.type !== 'application/pdf' ||
      !file.name.toLowerCase().endsWith('.pdf') ||
      file.size > 5 * 1024 * 1024 ||
      file.size === 0
    ) {
      setDocumentName('');
      setDocumentFile(null);
      setError('Pilih berkas PDF berukuran maksimal 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setDocumentName(file.name);
    setDocumentFile(file);
    setError('');
  };

  const applicantLabel = applicantTypes.find(({ value }) => value === applicantType)?.label;
  const overCapacity = building.capacity != null && Number(form.attendeeCount) > building.capacity;

  const stepsMeta = [
    { number: 1, title: 'Kategori & Berkas', icon: User },
    { number: 2, title: 'Waktu & Kegiatan', icon: Calendar },
    { number: 3, title: 'Tinjau & Kirim', icon: CheckCircle2 }
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Back Link */}
      <div className="mb-6">
        <Link
          href={`/gedung/${building.slug}?purpose=${purpose}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#17191B] hover:text-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke detail {building.name}</span>
        </Link>
      </div>

      {/* Header */}
      <header className="mb-8 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#17191B] px-3.5 py-1 text-xs font-semibold text-white">
          <Building2 size={14} aria-hidden="true" />
          <span>{building.name}</span>
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">
          {purpose === 'loan' ? 'Formulir Peminjaman Gedung' : 'Formulir Penyewaan Ruang & Gedung'}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#626A6C]">
          {purpose === 'loan'
            ? 'Alur pengajuan peminjaman ruang untuk kegiatan resmi civitas akademika Polinela.'
            : 'Alur pengajuan penyewaan ruang untuk instansi eksternal dan masyarakat umum.'}
        </p>
      </header>

      {/* Stepper Progress Indicator */}
      <nav aria-label="Tahapan formulir pengajuan" className="mb-8">
        <div className="relative flex items-center justify-between">
          <div className="absolute left-6 right-6 top-5 -z-0 h-1 bg-[#E1E5E1]" aria-hidden="true">
            <div
              className="h-full bg-[#17191B] transition-all duration-200"
              style={{
                width: step === 1 ? '0%' : step === 2 ? '50%' : '100%'
              }}
            />
          </div>

          {stepsMeta.map(({ number, title, icon: IconComponent }) => {
            const isCurrent = step === number;
            const isCompleted = step > number;

            return (
              <div key={number} className="relative z-10 flex flex-col items-center">
                <div
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`grid h-10 w-10 place-items-center rounded-full text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#17191B] text-white ring-4 ring-[#E1E5E1]'
                      : isCompleted
                      ? 'bg-[#245C4D] text-white'
                      : 'border-2 border-[#E1E5E1] bg-white text-[#626A6C]'
                  }`}
                >
                  {isCompleted ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <IconComponent size={16} aria-hidden="true" />}
                </div>
                <span
                  className={`mt-2 text-center text-xs font-semibold ${
                    isCurrent ? 'text-[#17191B]' : isCompleted ? 'text-[#245C4D]' : 'text-[#626A6C]'
                  }`}
                >
                  {title}
                </span>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Wizard Form Container */}
      <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 shadow-2xs sm:p-8">
        {/* Error Notification Alert */}
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-[16px] border border-[#991B1B]/25 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-[#991B1B]" aria-hidden="true" />
              <p className="leading-relaxed font-medium">{error}</p>
            </div>
            {conflictStatus && (
              <div className="mt-3 flex flex-wrap items-center gap-3 pl-7">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setConflictStatus(null);
                    setStep(2);
                  }}
                  className="inline-flex min-h-9 items-center rounded-full bg-[#991B1B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                >
                  Ubah Waktu Kegiatan
                </button>
                <Link
                  href={`/jadwal?gedung=${encodeURIComponent(building.id)}&purpose=${purpose}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center rounded-full border border-[#991B1B]/30 bg-white px-4 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                >
                  Lihat Kalender Jadwal (Tab Baru)
                </Link>
              </div>
            )}
          </div>
        )}

        {/* STEP 1: Kategori & Berkas */}
        {step === 1 && (
          <section aria-labelledby="applicant-heading" className="space-y-6">
            <div>
              <h2 id="applicant-heading" ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-[#17191B]">
                1. Kategori Pemohon &amp; Dokumen Awal
              </h2>
              <p className="mt-1 text-sm text-[#626A6C]">
                Pilih kategori yang sesuai dengan status akun Anda.
              </p>
            </div>

            <fieldset>
              <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-[#17191B]">
                Kategori Pemohon
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {applicantTypes
                  .filter(({ value }) => (purpose === 'rental' ? value === 'UMUM' : value !== 'UMUM'))
                  .map(({ value, label, desc }) => {
                    const selected = applicantType === value;
                    return (
                      <label
                        key={value}
                        className={`relative flex cursor-pointer flex-col justify-between rounded-[16px] border p-4 transition-colors ${
                          selected
                            ? 'border-[#17191B] bg-[#F4F5F2] ring-1 ring-[#17191B]'
                            : 'border-[#E1E5E1] bg-white hover:bg-[#F4F5F2]'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <input
                            type="radio"
                            name="applicantType"
                            value={value}
                            checked={selected}
                            onChange={() => {
                              setApplicantType(value);
                              setError('');
                            }}
                            className="mt-0.5 h-4 w-4 accent-[#17191B]"
                          />
                        </div>
                        <div className="mt-3">
                          <p className="text-sm font-bold text-[#17191B]">
                            {label}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#626A6C]">{desc}</p>
                        </div>
                      </label>
                    );
                  })}
              </div>
            </fieldset>

            {/* Selected Building Summary Pill */}
            <div className="flex items-center gap-3.5 rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#17191B] text-white">
                <Building2 size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Gedung Dipilih</p>
                <p className="truncate text-base font-bold text-[#17191B]">{building.name}</p>
                <p className="text-xs text-[#626A6C]">
                  {building.location || 'Kampus Polinela'}
                  {building.capacity != null ? ` · Kapasitas ${building.capacity.toLocaleString('id-ID')} orang` : ''}
                </p>
              </div>
            </div>

            {/* Upload PDF Dropzone for Mahasiswa */}
            {applicantType === 'MAHASISWA' && (
              <div className="space-y-2">
                <label htmlFor="student-document" className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                  Berkas Proposal / Surat Permohonan Mahasiswa (PDF Wajib)
                </label>

                <div
                  className={`relative flex flex-col items-center justify-center rounded-[16px] border-2 border-dashed p-6 text-center transition-colors ${
                    documentName
                      ? 'border-[#17191B] bg-[#F4F5F2]'
                      : 'border-[#E1E5E1] bg-[#F4F5F2]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id="student-document"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                    className="sr-only"
                  />

                  {documentName ? (
                    <div className="flex flex-col items-center">
                      <div className="grid h-12 w-12 place-items-center rounded-full bg-[#17191B] text-white">
                        <FileCheck size={22} aria-hidden="true" />
                      </div>
                      <p className="mt-3 max-w-sm truncate text-sm font-bold text-[#17191B]">{documentName}</p>
                      <p className="text-xs font-medium text-[#166534]">Berkas PDF siap diunggah</p>
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex min-h-9 items-center rounded-full border border-[#E1E5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                        >
                          Pilih berkas lain
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDocumentName('');
                            setDocumentFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#991B1B]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                        >
                          <X size={13} aria-hidden="true" /> Hapus berkas
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center">
                      <div className="grid h-12 w-12 place-items-center rounded-full border border-[#E1E5E1] bg-white text-[#17191B]">
                        <UploadCloud size={22} aria-hidden="true" />
                      </div>
                      <p className="mt-3 text-sm font-bold text-[#17191B]">
                        Unggah berkas PDF proposal atau surat pengantar kegiatan
                      </p>
                      <p className="mt-1 text-xs text-[#626A6C]">
                        Format .PDF resmi bertanda tangan pembina / pimpinan (Maksimal 5 MB)
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-[#17191B] bg-white px-5 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE]"
                      >
                        Pilih Berkas PDF
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 1 Actions */}
            <div className="flex justify-end border-t border-[#E1E5E1] pt-5">
              <button
                type="button"
                onClick={continueFromApplicant}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
              >
                <span>Lanjut ke Waktu &amp; Kegiatan</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 2: Rincian Kegiatan */}
        {step === 2 && (
          <section aria-labelledby="event-heading" className="space-y-6">
            <div>
              <h2 id="event-heading" ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-[#17191B]">
                2. Rincian &amp; Waktu Kegiatan
              </h2>
              <p className="mt-1 text-sm text-[#626A6C]">
                Waktu kegiatan menggunakan Waktu Indonesia Barat (WIB). Pastikan slot belum terisi di kalender.
              </p>
            </div>

            {/* Event Name */}
            <div className="space-y-1.5">
              <label htmlFor="eventName" className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                Nama Kegiatan <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="eventName"
                name="eventName"
                value={form.eventName}
                onChange={updateField}
                required
                minLength={3}
                maxLength={100}
                aria-invalid={Boolean(fieldErrors.eventName)}
                aria-describedby={fieldErrors.eventName ? 'eventName-error' : undefined}
                placeholder="Contoh: Seminar Nasional Rekayasa Perangkat Lunak 2026"
                className={`min-h-11 w-full rounded-[12px] border bg-white px-3.5 py-2.5 text-sm text-[#17191B] ${
                  fieldErrors.eventName ? 'border-[#991B1B]' : 'border-[#E1E5E1]'
                }`}
              />
              {fieldErrors.eventName && (
                <p id="eventName-error" className="flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
                  <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.eventName}
                </p>
              )}
            </div>

            {/* Event Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="eventDescription" className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                  Deskripsi Kegiatan (Opsional)
                </label>
                <span className="text-xs text-[#626A6C]">{form.eventDescription.length}/2.000 karakter</span>
              </div>
              <textarea
                id="eventDescription"
                name="eventDescription"
                value={form.eventDescription}
                onChange={updateField}
                rows={3}
                maxLength={2000}
                aria-invalid={Boolean(fieldErrors.eventDescription)}
                aria-describedby={fieldErrors.eventDescription ? 'eventDescription-error' : undefined}
                placeholder="Jelaskan secara ringkas agenda, penyelenggara, dan tujuan kegiatan..."
                className={`w-full rounded-[12px] border bg-white px-3.5 py-2.5 text-sm text-[#17191B] ${
                  fieldErrors.eventDescription ? 'border-[#991B1B]' : 'border-[#E1E5E1]'
                }`}
              />
              {fieldErrors.eventDescription && (
                <p id="eventDescription-error" className="flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
                  <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.eventDescription}
                </p>
              )}
            </div>

            {/* Date Pickers */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="startsAt" className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                  Waktu Mulai (WIB) <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="startsAt"
                  name="startsAt"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={updateField}
                  required
                  aria-invalid={Boolean(fieldErrors.startsAt)}
                  aria-describedby={fieldErrors.startsAt ? 'startsAt-error' : undefined}
                  className={`min-h-11 w-full rounded-[12px] border bg-white px-3.5 py-2.5 text-sm text-[#17191B] ${
                    fieldErrors.startsAt ? 'border-[#991B1B]' : 'border-[#E1E5E1]'
                  }`}
                />
                {fieldErrors.startsAt && (
                  <p id="startsAt-error" className="flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
                    <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.startsAt}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="endsAt" className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                  Waktu Selesai (WIB) <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="endsAt"
                  name="endsAt"
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={updateField}
                  required
                  aria-invalid={Boolean(fieldErrors.endsAt)}
                  aria-describedby={fieldErrors.endsAt ? 'endsAt-error' : undefined}
                  className={`min-h-11 w-full rounded-[12px] border bg-white px-3.5 py-2.5 text-sm text-[#17191B] ${
                    fieldErrors.endsAt ? 'border-[#991B1B]' : 'border-[#E1E5E1]'
                  }`}
                />
                {fieldErrors.endsAt && (
                  <p id="endsAt-error" className="flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
                    <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.endsAt}
                  </p>
                )}
              </div>
            </div>

            {purpose === 'rental' && (
              <div className="rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2] p-3.5 text-xs text-[#17191B]">
                {quoteLoading ? (
                  <span>Menghitung referensi tarif sewa untuk durasi yang dipilih…</span>
                ) : rentalRate ? (
                  <span>
                    Referensi tarif aktif: <strong>{rentalRate.name}</strong> ({formatCurrencyAmount(rentalRate.amount, rentalRate.currency)} / {rentalRate.unit})
                  </span>
                ) : (
                  <span className="text-[#854D0E]">
                    Pilih waktu mulai dan selesai yang valid untuk memuat referensi tarif sewa gedung.
                  </span>
                )}
              </div>
            )}

            {/* Attendee Count */}
            <div className="space-y-1.5">
              <label htmlFor="attendeeCount" className="block text-xs font-bold uppercase tracking-wider text-[#17191B]">
                Estimasi Jumlah Peserta
              </label>
              <div className="relative max-w-xs">
                <Users size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" aria-hidden="true" />
                <input
                  id="attendeeCount"
                  name="attendeeCount"
                  type="number"
                  min="1"
                  step="1"
                  value={form.attendeeCount}
                  onChange={updateField}
                  aria-invalid={Boolean(fieldErrors.attendeeCount)}
                  aria-describedby={fieldErrors.attendeeCount ? 'attendeeCount-error' : undefined}
                  placeholder="Contoh: 150"
                  className={`min-h-11 w-full rounded-[12px] border bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#17191B] ${
                    fieldErrors.attendeeCount ? 'border-[#991B1B]' : 'border-[#E1E5E1]'
                  }`}
                />
              </div>
              {fieldErrors.attendeeCount && (
                <p id="attendeeCount-error" className="flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
                  <AlertCircle size={13} aria-hidden="true" /> {fieldErrors.attendeeCount}
                </p>
              )}
              {overCapacity && !fieldErrors.attendeeCount && (
                <p role="status" className="mt-1 text-xs font-medium text-[#854D0E]">
                  Jumlah peserta ({form.attendeeCount}) melebihi kapasitas tercatat gedung ({building.capacity} orang).
                </p>
              )}
            </div>

            {/* Additional Facilities Selection */}
            {(building.facilities ?? []).length > 0 && (
              <fieldset className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4">
                <legend className="px-1 text-xs font-bold uppercase tracking-wider text-[#17191B]">
                  Kebutuhan Sarana Ruang
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {building.facilities.map(({ facility }) => {
                    const checked = requestedFacilityIds.includes(facility.id);
                    return (
                      <label key={facility.id} className="relative cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setRequestedFacilityIds((cur) =>
                              e.target.checked ? [...cur, facility.id] : cur.filter((id) => id !== facility.id)
                            )
                          }
                          className="peer sr-only"
                        />
                        <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17191B] transition-colors hover:border-[#17191B] peer-focus-visible:ring-2 peer-focus-visible:ring-[#245C4D] peer-checked:border-[#17191B] peer-checked:bg-[#17191B] peer-checked:text-white">
                          <CheckCircle2 size={13} className={checked ? 'inline' : 'hidden peer-checked:inline'} aria-hidden="true" />
                          <span>{facility.name}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-[#626A6C]">
                  Sarana yang dipilih akan dicantumkan pada rincian permohonan untuk diperiksa ketersediaannya oleh petugas gedung.
                </p>
              </fieldset>
            )}

            {/* Step 2 Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1E5E1] pt-5">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(1);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={continueFromEvent}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
              >
                <span>Tinjau Pengajuan</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: Tinjau & Kirim */}
        {step === 3 && (
          <section aria-labelledby="review-heading" className="space-y-6">
            <div>
              <h2 id="review-heading" ref={stepHeadingRef} tabIndex={-1} className="text-xl font-bold text-[#17191B]">
                3. Tinjau Rincian Pengajuan
              </h2>
              <p className="mt-1 text-sm text-[#626A6C]">
                Periksa kembali rincian kegiatan dan jadwal sebelum dikirim ke Subbagian Rumah Tangga.
              </p>
            </div>

            {/* Summary Review Card */}
            <div className="overflow-hidden rounded-[18px] border border-[#E1E5E1] bg-[#F4F5F2]">
              <div className="bg-[#17191B] px-5 py-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/75">Ringkasan Permohonan</p>
                <p className="mt-0.5 text-base font-bold">{form.eventName}</p>
              </div>

              <dl className="divide-y divide-[#E1E5E1] p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2 py-2.5">
                  <dt className="text-[#626A6C]">Kategori Pemohon</dt>
                  <dd className="font-semibold text-[#17191B]">{applicantLabel}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2.5">
                  <dt className="text-[#626A6C]">Skema Pengajuan</dt>
                  <dd className="font-semibold text-[#245C4D]">
                    {applicantType === 'UMUM' ? 'Penyewaan Luar Kampus' : 'Peminjaman Civitas Polinela'}
                  </dd>
                </div>
                {purpose === 'rental' && rentalRate && (
                  <div className="flex flex-wrap justify-between gap-2 py-2.5">
                    <dt className="text-[#626A6C]">Tarif Referensi</dt>
                    <dd className="font-semibold text-[#17191B]">
                      {rentalRate.name}: {formatCurrencyAmount(rentalRate.amount, rentalRate.currency)} / {rentalRate.unit}
                    </dd>
                  </div>
                )}
                <div className="flex flex-wrap justify-between gap-2 py-2.5">
                  <dt className="text-[#626A6C]">Gedung Dipilih</dt>
                  <dd className="font-semibold text-[#17191B]">{building.name}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2 py-2.5">
                  <dt className="text-[#626A6C]">Waktu Mulai – Selesai (WIB)</dt>
                  <dd className="font-mono text-xs font-semibold text-[#17191B] sm:text-sm">
                    {formatDateTime(localDateTimeToIso(form.startsAt))} – {formatDateTime(localDateTimeToIso(form.endsAt))}
                  </dd>
                </div>
                {form.attendeeCount && (
                  <div className="flex flex-wrap justify-between gap-2 py-2.5">
                    <dt className="text-[#626A6C]">Perkiraan Peserta</dt>
                    <dd className="font-semibold text-[#17191B]">{form.attendeeCount} orang</dd>
                  </div>
                )}
                {requestedFacilityIds.length > 0 && (
                  <div className="flex flex-wrap justify-between gap-2 py-2.5">
                    <dt className="text-[#626A6C]">Sarana Diminta</dt>
                    <dd className="max-w-[65%] text-right font-semibold text-[#17191B]">
                      {building.facilities
                        .filter(({ facility }) => requestedFacilityIds.includes(facility.id))
                        .map(({ facility }) => facility.name)
                        .join(', ')}
                    </dd>
                  </div>
                )}
                {applicantType === 'MAHASISWA' && (
                  <div className="flex flex-wrap justify-between gap-2 py-2.5">
                    <dt className="text-[#626A6C]">Berkas Proposal PDF</dt>
                    <dd className="max-w-[65%] truncate font-semibold text-[#17191B]">{documentName}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Checkbox Statement */}
            <label className="flex cursor-pointer items-start gap-3 rounded-[16px] border border-[#E1E5E1] bg-white p-4 text-sm leading-relaxed text-[#17191B] hover:bg-[#F4F5F2]">
              <input
                type="checkbox"
                checked={confirmedDetails}
                onChange={(e) => setConfirmedDetails(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-[#17191B]"
              />
              <span>
                Saya menyatakan rincian kegiatan di atas sudah benar dan bersedia mengikuti prosedur verifikasi serta tata tertib penggunaan fasilitas Polinela.
              </span>
            </label>

            {/* Status / Auth notice badge */}
            <div
              role="status"
              className={`rounded-[16px] border p-4 text-sm ${
                !sessionAvailable || !canSubmitForPurpose
                  ? 'border-[#854D0E]/30 bg-[#FEF3C7] text-[#854D0E]'
                  : 'border-[#E1E5E1] bg-[#F4F5F2] text-[#17191B]'
              }`}
            >
              {!canSubmitForPurpose ? (
                <p>Tarif sewa untuk jadwal ini belum tersedia di sistem. Silakan periksa jadwal lain atau hubungi pengelola.</p>
              ) : sessionAvailable ? (
                <p>Setelah dikirim, pengajuan Anda akan masuk ke antrean pemeriksaan Subbagian Rumah Tangga dan dapat dipantau melalui halaman Pengajuan Saya.</p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-medium">Anda perlu masuk ke akun pemohon sebelum mengirim pengajuan ini.</p>
                  <Link
                    href="/masuk"
                    className="inline-flex min-h-9 items-center rounded-full bg-[#17191B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2F3336]"
                  >
                    Masuk ke Akun
                  </Link>
                </div>
              )}
            </div>

            {draftId && (
              <p className="text-sm text-[#854D0E]">
                Draf pengajuan mahasiswa telah tercatat. Jika proses terputus,{' '}
                <Link href={`/akun/pengajuan/${encodeURIComponent(draftId)}`} className="font-semibold underline">
                  buka detail pengajuan untuk melanjutkan
                </Link>
                .
              </p>
            )}

            {/* Step 3 Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1E5E1] pt-5">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(2);
                }}
                disabled={Boolean(draftId) || submitting}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Ubah Rincian</span>
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!sessionAvailable || !canSubmitForPurpose || !confirmedDetails || submitting}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:cursor-not-allowed disabled:bg-[#E1E5E1] disabled:text-[#626A6C]"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
                    <span>Mengirim Pengajuan...</span>
                  </>
                ) : (
                  <>
                    <span>Kirim Pengajuan</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

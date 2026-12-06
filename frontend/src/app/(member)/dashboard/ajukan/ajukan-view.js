'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import {
  Building2,
  Calendar,
  CalendarDays,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  UploadCloud,
  FileCheck,
  X,
  Search,
  LogIn,
  ShieldCheck,
  Layers,
  ChevronRight
} from 'lucide-react';

import {
  createBooking,
  getAvailability,
  getBuildings,
  getCurrentUser,
  getServiceInformation,
  getRentalQuote,
  submitStudentBooking,
  uploadStudentDocument
} from '@/lib/api-client';
import { localDateTimeToIso, formatDateTime } from '@/lib/formatters';
import { formatCurrencyAmount } from '@/lib/currency-format';
import { getApiErrorState } from '@/lib/api-error-state';
import { useDashboardSession } from '@/hooks/use-dashboard-session';
import ServiceInformation from '@/components/service-information';
import { normalizeWhatsApp, WHATSAPP_HELP, WHATSAPP_ERROR } from '@/lib/whatsapp.mjs';

const CATEGORY_LABELS = {
  MAHASISWA: 'Sivitas Akademika (Mahasiswa)',
  DOSEN_PEGAWAI: 'Sivitas Akademika (Dosen & Teknisi)',
  UMUM: 'Masyarakat Umum (Eksternal)'
};

const CATEGORY_BADGES = {
  MAHASISWA: 'Internal · Mahasiswa (Wajib Proposal PDF)',
  DOSEN_PEGAWAI: 'Internal · Akademik & Unit Kerja',
  UMUM: 'Eksternal · Tarif Layanan BLU'
};

export default function DashboardAjukanView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramGedung = searchParams.get('gedung') || '';
  const paramBuildingId = searchParams.get('buildingId') || '';
  const paramDate = searchParams.get('date') || '';
  const paramPurpose = searchParams.get('purpose') || '';
  const returnParams = new URLSearchParams();
  if (paramGedung) returnParams.set('gedung', paramGedung);
  if (paramBuildingId) returnParams.set('buildingId', paramBuildingId);
  if (paramDate) returnParams.set('date', paramDate);
  if (paramPurpose) returnParams.set('purpose', paramPurpose);
  const returnPath = '/dashboard/ajukan' + (returnParams.size ? '?' + returnParams : '');

  // Auth & Session
  const session = useDashboardSession();
  const { scope } = session;
  const {
    data: mePayload,
    isLoading: meSwrLoading,
    error: meError
  } = useSWR(scope ? ['me-profile-session', scope] : null, () => getCurrentUser(), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false
  });
  const meLoading = session.isPending || meSwrLoading;

  const user = mePayload?.data || null;
  const userCategory = user?.applicantCategory || user?.accountCategory || 'MAHASISWA';
  const isRental = userCategory === 'UMUM';
  const { data: serviceInfo } = useSWR('public-service-info', getServiceInformation);
  const rentalUnavailable = isRental && serviceInfo?.data?.rentalOpen !== true;

  // Buildings list
  const { data: buildingsPayload, isLoading: buildingsLoading } = useSWR(
    'dashboard-ajukan-buildings',
    () => getBuildings({ page: 1, pageSize: 100 }),
    { revalidateOnFocus: false }
  );

  const buildings = useMemo(() => buildingsPayload?.data || [], [buildingsPayload]);

  // Selected Building State
  const [selectedBuildingSlug, setSelectedBuildingSlug] = useState(paramGedung);
  const [selectedBuildingId, setSelectedBuildingId] = useState(paramBuildingId);
  const [buildingSearch, setBuildingSearch] = useState('');

  // Selected Building Object
  const selectedBuilding = useMemo(() => {
    if (selectedBuildingSlug) {
      const match = buildings.find((b) => b.slug === selectedBuildingSlug);
      if (match) return match;
    }
    if (selectedBuildingId) {
      const match = buildings.find((b) => b.id === selectedBuildingId);
      if (match) return match;
    }
    return null;
  }, [buildings, selectedBuildingSlug, selectedBuildingId]);

  // Form State
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    phone: null,
    eventName: '',
    eventDescription: '',
    startsAt: paramDate ? `${paramDate}T08:00` : '',
    endsAt: paramDate ? `${paramDate}T17:00` : '',
    attendeeCount: ''
  });
  const phone = form.phone ?? user?.phone ?? '';
  const [requestedFacilityIds, setRequestedFacilityIds] = useState([]);
  const [documentFile, setDocumentFile] = useState(null);
  const [documentName, setDocumentName] = useState('');
  const fileInputRef = useRef(null);

  // Quote State for Rental
  const [quoteState, setQuoteState] = useState({ key: '', rate: null });
  const [availabilityResult, setAvailabilityResult] = useState(null);
  const [availabilityRetry, setAvailabilityRetry] = useState(0);

  // Submission State
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const requestAttemptRef = useRef(null);
  const submitLock = useRef(false);
  const draftFinished = useRef(false);
  const errorRef = useRef(null);
  const [draftProgress, setDraftProgress] = useState(null);
  const [restoredKey, setRestoredKey] = useState('');
  const [restoredDraft, setRestoredDraft] = useState(false);
  const storageKey = user?.id ? 'venueconnect:application:' + user.id + ':' + returnPath : '';

  useEffect(() => {
    if (!storageKey) return;
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
        if (saved?.form && Date.now() - saved.savedAt < 2 * 60 * 60 * 1000) {
          setForm(saved.form);
          setSelectedBuildingSlug(saved.slug || '');
          setSelectedBuildingId(saved.buildingId || '');
          setRequestedFacilityIds(Array.isArray(saved.facilities) ? saved.facilities : []);
          setStep(saved.step > 1 ? 2 : 1);
          setDraftProgress(saved.progress || null);
          requestAttemptRef.current = saved.attempt || null;
          setRestoredDraft(true);
        } else if (saved) {
          sessionStorage.removeItem(storageKey);
        }
      } catch {
        // The booking form remains usable without browser storage.
      }
      setRestoredKey(storageKey);
    }, 0);
    return () => clearTimeout(timer);
  }, [storageKey]);

  function saveDraft(progress = draftProgress) {
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        savedAt: Date.now(), form, step, slug: selectedBuildingSlug, buildingId: selectedBuildingId,
        facilities: requestedFacilityIds, progress, attempt: requestAttemptRef.current
      }));
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }

  useEffect(() => {
    if (!storageKey || restoredKey !== storageKey || draftFinished.current) return;
    if (!(step > 1 || form.eventName || form.eventDescription)) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        savedAt: Date.now(), form, step, slug: selectedBuildingSlug, buildingId: selectedBuildingId,
        facilities: requestedFacilityIds, progress: draftProgress, attempt: requestAttemptRef.current
      }));
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }, [storageKey, restoredKey, step, form, selectedBuildingSlug, selectedBuildingId, requestedFacilityIds, draftProgress]);

  useEffect(() => {
    if (generalError) errorRef.current?.focus();
  }, [generalError]);

  // Calculate rental quote
  const quoteKey = [selectedBuilding?.id, form.startsAt, form.endsAt].join('|');
  const rentalRate = quoteState.key === quoteKey ? quoteState.rate : null;

  useEffect(() => {
    if (!isRental || !selectedBuilding?.id) return;
    const startsAt = localDateTimeToIso(form.startsAt);
    const endsAt = localDateTimeToIso(form.endsAt);
    if (!startsAt || !endsAt || Date.parse(startsAt) <= Date.now() || Date.parse(endsAt) <= Date.parse(startsAt)) {
      const timer = setTimeout(() => setQuoteState({ key: quoteKey, rate: null }), 0);
      return () => clearTimeout(timer);
    }
    const controller = new AbortController();
    getRentalQuote(selectedBuilding.id, startsAt, endsAt, { signal: controller.signal })
      .then((rate) => {
        if (!controller.signal.aborted) setQuoteState({ key: quoteKey, rate });
      })
      .catch(() => {
        if (!controller.signal.aborted) setQuoteState({ key: quoteKey, rate: null });
      });
    return () => controller.abort();
  }, [isRental, selectedBuilding?.id, form.startsAt, form.endsAt, quoteKey]);

  const startIso = localDateTimeToIso(form.startsAt);
  const endIso = localDateTimeToIso(form.endsAt);
  const buildingId = selectedBuilding?.id;
  const availabilityKey = buildingId && startIso && endIso &&
    Date.parse(endIso) > Date.parse(startIso)
    ? [buildingId, startIso, endIso, availabilityRetry].join('|')
    : null;
  const availabilityStatus = !availabilityKey ? 'idle'
    : availabilityResult?.key === availabilityKey ? availabilityResult.status : 'checking';

  useEffect(() => {
    if (!availabilityKey) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (Date.parse(startIso) <= Date.now()) {
        setAvailabilityResult({ key: availabilityKey, status: 'idle' });
        return;
      }
      try {
        const response = await getAvailability({
          buildingId, startDate: startIso, endDate: endIso, signal: controller.signal
        });
        if (!response?.success || typeof response.data?.isAvailable !== 'boolean') {
          throw new Error('Respons ketersediaan tidak valid.');
        }
        if (!controller.signal.aborted) {
          setAvailabilityResult({ key: availabilityKey, status: response.data.isAvailable ? 'available' : 'conflict' });
        }
      } catch {
        if (!controller.signal.aborted) setAvailabilityResult({ key: availabilityKey, status: 'error' });
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [availabilityKey, buildingId, startIso, endIso]);

  // Filtered buildings list for selection
  const filteredBuildings = useMemo(() => {
    const q = buildingSearch.trim().toLowerCase();
    return buildings.filter((b) => {
      // Must be eligible for user's category
      if (isRental && !b.publicRentalEnabled) return false;
      if (!isRental && !b.internalLoanEnabled) return false;
      if (!q) return true;
      return (
        b.name?.toLowerCase().includes(q) ||
        b.location?.toLowerCase().includes(q) ||
        b.description?.toLowerCase().includes(q)
      );
    });
  }, [buildings, buildingSearch, isRental]);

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
      setGeneralError('Pilih berkas PDF berukuran maksimal 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setDocumentName(file.name);
    setDocumentFile(file);
    setGeneralError('');
  };

  const validateStep2 = () => {
    const errs = {};
    if (!normalizeWhatsApp(phone)) errs.phone = WHATSAPP_ERROR;
    if (!form.eventName.trim() || form.eventName.trim().length < 3) {
      errs.eventName = 'Nama kegiatan wajib diisi minimal 3 karakter.';
    }
    const startsAtIso = localDateTimeToIso(form.startsAt);
    const endsAtIso = localDateTimeToIso(form.endsAt);
    const startsAtMs = startsAtIso ? Date.parse(startsAtIso) : NaN;
    const endsAtMs = endsAtIso ? Date.parse(endsAtIso) : NaN;

    if (!Number.isFinite(startsAtMs) || startsAtMs <= Date.now()) {
      errs.startsAt = 'Waktu mulai harus waktu yang akan datang.';
    }
    if (!Number.isFinite(endsAtMs) || !Number.isFinite(startsAtMs) || endsAtMs <= startsAtMs) {
      errs.endsAt = 'Waktu selesai harus lebih akhir dari waktu mulai.';
    }
    if (form.attendeeCount) {
      const count = Number(form.attendeeCount);
      if (!Number.isInteger(count) || count < 1) {
        errs.attendeeCount = 'Jumlah peserta harus berupa angka positif.';
      } else if (selectedBuilding?.capacity && count > selectedBuilding.capacity) {
        errs.attendeeCount = `Melebihi kapasitas maksimal gedung (${selectedBuilding.capacity} orang).`;
      }
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setGeneralError('Periksa kembali nomor WhatsApp, data kegiatan, dan jadwal yang ditandai merah.');
      return false;
    }
    if (userCategory === 'MAHASISWA' && !documentFile) {
      setGeneralError('Berkas PDF proposal / surat permohonan wajib diunggah untuk mahasiswa.');
      return false;
    }
    if (availabilityStatus === 'checking' || availabilityStatus === 'error') {
      setGeneralError(availabilityStatus === 'checking' ? 'Tunggu hingga pemeriksaan jadwal selesai.' : 'Coba periksa ulang ketersediaan jadwal sebelum melanjutkan.');
      return false;
    }
    if (availabilityStatus === 'conflict') {
      setGeneralError('Waktu yang dipilih bertabrakan dengan jadwal lain. Silakan ubah waktu sebelum melanjutkan.');
      return false;
    }
    setGeneralError('');
    return true;
  };

  const handleFinalSubmit = async () => {
    if (!agreeTerms || submitLock.current || draftFinished.current || !selectedBuilding) return;
    if (!normalizeWhatsApp(phone)) {
      setFieldErrors((prev) => ({ ...prev, phone: WHATSAPP_ERROR }));
      setGeneralError(draftProgress
        ? 'Lengkapi nomor WhatsApp di Profil & Identitas, lalu kembali ke pengajuan ini.'
        : 'Nomor WhatsApp yang valid wajib disertakan dalam pengajuan.');
      if (!draftProgress) setStep(2);
      return;
    }
    if (rentalUnavailable) {
      setGeneralError('Pengajuan sewa belum tersedia. Periksa informasi layanan resmi sebelum mengirim.');
      return;
    }
    if (!draftProgress && availabilityStatus !== 'available') {
      setGeneralError('Periksa kembali ketersediaan jadwal sebelum mengirim.');
      setStep(2);
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    let progress = draftProgress;
    let stage = 'create';
    setGeneralError('');
    try {
      const bookingPayload = {
        phone: normalizeWhatsApp(phone),
        buildingId: selectedBuilding.id,
        bookingType: isRental ? 'RENTAL' : 'INTERNAL',
        applicantCategory: userCategory,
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

      saveDraft(progress);
      if (!progress) {
        const response = await createBooking({
          ...bookingPayload,
          requestKey: requestAttemptRef.current.key
        });
        const id = response.data?.id;
        if (!id) throw new Error('Respons pembuatan pengajuan tidak valid.');
        progress = { id, uploaded: false };
        if (userCategory === 'MAHASISWA') {
          setDraftProgress(progress);
          saveDraft(progress);
        }
      }

      if (userCategory === 'MAHASISWA') {
        if (!progress.uploaded) {
          stage = 'upload';
          if (!documentFile) throw new Error('Pilih kembali berkas PDF proposal.');
          await uploadStudentDocument(progress.id, documentFile);
          progress = { ...progress, uploaded: true };
          setDraftProgress(progress);
          saveDraft(progress);
        }
        stage = 'submit';
        await submitStudentBooking(progress.id);
      }

      draftFinished.current = true;
      try {
        if (storageKey) sessionStorage.removeItem(storageKey);
      } catch {
        // No browser draft to clear.
      }
      router.push('/akun/pengajuan/' + encodeURIComponent(progress.id) + '/konfirmasi');
    } catch (err) {
      const state = getApiErrorState(err, 'pengajuan');
      const explanation = stage === 'upload' ? 'Draft sudah dibuat, tetapi unggahan proposal belum selesai.'
        : stage === 'submit' ? 'Proposal sudah diunggah, tetapi pengiriman draft belum terkonfirmasi.'
        : 'Pengajuan belum berhasil dibuat.';
      setGeneralError(explanation + ' ' + (state.message || 'Silakan coba lagi.'));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  // Loading skeleton while user role/profile is resolving
  if (meLoading) {
    return (
      <div className="space-y-5" role="status" aria-label="Memuat formulir pengajuan">
        <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-3 border-b border-[#E8ECE8] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="h-6 w-64 animate-pulse rounded-md bg-[#E8ECE8]" />
              <div className="h-4 w-80 animate-pulse rounded bg-[#F4F5F2]" />
            </div>
            <div className="flex gap-2">
              <div className="h-10 w-36 animate-pulse rounded-lg bg-[#F4F5F2]" />
              <div className="h-10 w-36 animate-pulse rounded-lg bg-[#F4F5F2]" />
            </div>
          </div>
          <div className="mt-4 flex gap-4">
            <div className="h-6 w-28 animate-pulse rounded-full bg-[#F4F5F2]" />
            <div className="h-6 w-32 animate-pulse rounded-full bg-[#F4F5F2]" />
            <div className="h-6 w-28 animate-pulse rounded-full bg-[#F4F5F2]" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl bg-white border border-[#D9DFD9]" />
          ))}
        </div>
      </div>
    );
  }

  // Auth gate check
  if (!meLoading && (meError?.status === 401 || !user)) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-2xl border border-[#D9DFD9] bg-white p-6 text-center shadow-xs sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F2EE] text-[#245C4D]">
          <LogIn size={22} />
        </div>
        <h1 className="mt-4 text-lg font-bold text-[#17191B]">Masuk ke Akun Terlebih Dahulu</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#626A6C]">
          Pengajuan peminjaman dan penyewaan gedung dilakukan melalui Dashboard akun Anda. Silakan masuk atau daftar akun.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link
            href={`/masuk?redirect=${encodeURIComponent(returnPath)}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
          >
            <LogIn size={14} />
            <span>Masuk ke Akun</span>
          </Link>
          <Link
            href="/gedung"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#D9DFD9] bg-white px-3.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <span>Katalog Gedung</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {isRental && <ServiceInformation paymentOnly />}
      {/* 1. Header Command Bar (Consistent with Dashboard Header) */}
      <header className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#E8ECE8] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-[#17191B] sm:text-lg">
                {isRental ? 'Formulir Pengajuan Penyewaan Gedung' : 'Formulir Pengajuan Peminjaman Gedung'}
              </h1>
              <span className="inline-flex items-center rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#173B32]">
                {CATEGORY_BADGES[userCategory] || userCategory}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#626A6C]">
              Pilih gedung, sesuaikan tanggal &amp; waktu kegiatan (WIB), serta kirimkan permohonan Anda ke sistem.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <ArrowLeft size={13} />
              <span>Kembali ke Dashboard</span>
            </Link>
            <Link
              href="/jadwal"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              <CalendarDays size={14} className="text-[#245C4D]" />
              <span>Cek Kalender Umum</span>
            </Link>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-4">
          {[
            { num: 1, label: 'Pilih Gedung' },
            { num: 2, label: 'Jadwal & Berkas' },
            { num: 3, label: 'Tinjau & Kirim' }
          ].map((st) => (
            <div key={st.num} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  step === st.num
                    ? 'bg-[#17191B] text-white'
                    : step > st.num
                      ? 'bg-[#245C4D] text-white'
                      : 'border border-[#D9DFD9] bg-[#F4F5F2] text-[#626A6C]'
                }`}
              >
                {step > st.num ? '✓' : st.num}
              </span>
              <span
                className={`text-xs font-semibold ${
                  step === st.num ? 'text-[#17191B]' : 'text-[#626A6C]'
                }`}
              >
                {st.label}
              </span>
              {st.num < 3 && <ChevronRight size={13} className="text-[#9CA3AF]" />}
            </div>
          ))}
        </div>
      </header>

      {paramPurpose && paramPurpose !== (isRental ? 'rental' : 'loan') && (
        <p role="status" className="rounded-xl border bg-white p-3 text-sm">
          Jenis layanan mengikuti kategori akun Anda. {isRental ? 'Pilih gedung yang tersedia untuk penyewaan umum.' : 'Pilih gedung yang tersedia untuk peminjaman sivitas.'}
        </p>
      )}
      {restoredDraft && !draftProgress && (
        <p role="status" className="rounded-xl border bg-white p-3 text-sm">
          Isian pengajuan dipulihkan dari tab ini. Jika diperlukan, pilih kembali berkas proposal.
        </p>
      )}
      {draftProgress && (
        <div className="rounded-xl border border-[#C8D9D3] bg-[#E8F2EE] p-3 text-sm text-[#173B32]">
          <p>{draftProgress.uploaded ? 'Proposal sudah diunggah. Anda dapat melanjutkan pengiriman dari detail draft.' : 'Draft sudah tersimpan. Anda dapat melanjutkan unggah dan pengiriman dari detail draft.'}</p>
          <Link
            href={'/dashboard/' + encodeURIComponent(draftProgress.id)}
            onClick={() => {
              draftFinished.current = true;
              try { sessionStorage.removeItem(storageKey); } catch { /* Storage unavailable. */ }
            }}
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            Lanjutkan draft
          </Link>
        </div>
      )}

      {/* General Alert */}
      {generalError && (
        <div
          role="alert"
          ref={errorRef}
          tabIndex={-1}
          className="flex items-center gap-2 rounded-xl border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#991B1B]"
        >
          <AlertTriangle size={15} className="shrink-0" />
          <div>
            <p>{generalError}</p>
            {Object.entries(fieldErrors).some(([, value]) => value) && (
              <ul className="mt-1 list-disc pl-4">
                {Object.entries(fieldErrors).filter(([, value]) => value).map(([id, value]) => (
                  <li key={id}><a className="underline" href={'#' + id} onClick={(event) => {
                    event.preventDefault();
                    document.getElementById(id)?.focus();
                  }}>{value}</a></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* STEP 1: PILIH GEDUNG (If not selected or if user wants to change) */}
      {(!draftProgress || !restoredDraft) && (!selectedBuilding || step === 1) ? (
        <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#17191B]">Pilih Gedung atau Ruangan</h2>
              <p className="mt-0.5 text-xs text-[#626A6C]">
                {isRental
                  ? 'Menampilkan gedung kampus yang terbuka untuk penyewaan luar (BLU).'
                  : 'Menampilkan gedung kampus yang mendukung peminjaman kegiatan civitas Polinela.'}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#626A6C]"
              />
              <input
                id="ajukan-building-search"
                name="buildingSearch"
                type="search"
                aria-label="Cari nama gedung"
                value={buildingSearch}
                onChange={(e) => setBuildingSearch(e.target.value)}
                placeholder="Cari nama gedung..."
                className="h-9 w-full rounded-lg border border-[#D9DFD9] bg-white pl-8 pr-3 text-xs text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D]"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {buildingsLoading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="h-36 animate-pulse rounded-xl bg-[#F4F5F2]" />
              ))
            ) : filteredBuildings.length === 0 ? (
              <div className="col-span-full rounded-xl border border-dashed border-[#D9DFD9] p-8 text-center text-xs text-[#626A6C]">
                Tidak ada gedung yang cocok dengan kriteria pencarian.
              </div>
            ) : (
              filteredBuildings.map((b) => {
                const isCurrent = selectedBuilding?.id === b.id;
                return (
                  <div
                    key={b.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                      isCurrent
                        ? 'border-[#245C4D] bg-[#E8F2EE]/20 ring-1 ring-[#245C4D]'
                        : 'border-[#D9DFD9] bg-white hover:border-[#17191B]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#17191B]">{b.name}</h3>
                        <span className="shrink-0 rounded bg-[#F4F5F2] px-2 py-0.5 text-[10px] font-semibold text-[#505759]">
                          {b.capacity ? `${b.capacity} orang` : 'Kapasitas fleksibel'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#626A6C]">
                        {b.description || b.location || 'Kampus Politeknik Negeri Lampung'}
                      </p>
                      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#505759]">
                        <Layers size={12} className="text-[#245C4D]" />
                        <span>{(b.facilities || []).length} fasilitas terpasang</span>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between border-t border-[#E1E5E1] pt-3">
                      <Link
                        href={`/jadwal?gedung=${encodeURIComponent(b.id)}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#245C4D] hover:underline"
                      >
                        <Calendar size={11} />
                        <span>Cek Jadwal Kosong</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isCurrent) setRequestedFacilityIds([]);
                          setSelectedBuildingSlug(b.slug);
                          setSelectedBuildingId(b.id);
                          setStep(2);
                          setGeneralError('');
                        }}
                        className={`inline-flex min-h-11 sm:h-8 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                          isCurrent
                            ? 'bg-[#245C4D] text-white'
                            : 'bg-[#17191B] text-white hover:bg-[#245C4D]'
                        }`}
                      >
                        <span>{isCurrent ? 'Lanjutkan' : 'Pilih Gedung'}</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      ) : null}

      {/* STEP 2: JADWAL, RINCIAN KEGIATAN & BERKAS */}
      {(!draftProgress || !restoredDraft) && selectedBuilding && step === 2 && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Column: Form Details (8 cols) */}
          <section className="space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-6 lg:col-span-8">
            <div className="flex items-center justify-between border-b border-[#E1E5E1] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#17191B]">Isi Rincian Pengajuan</h2>
                <p className="mt-0.5 text-xs text-[#626A6C]">
                  Gedung terpilih: <strong className="text-[#17191B]">{selectedBuilding.name}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#D9DFD9] px-2.5 text-xs font-semibold text-[#505759] hover:bg-[#F4F5F2]"
              >
                <span>Ganti Gedung</span>
              </button>
            </div>

            <div>
              <label htmlFor="application-phone" className="block text-xs font-bold text-[#17191B]">
                Nomor WhatsApp (wajib)
              </label>
              <input
                id="application-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={40}
                value={phone}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, phone: event.target.value }));
                  setFieldErrors((prev) => ({ ...prev, phone: '' }));
                }}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? 'application-phone-help application-phone-error' : 'application-phone-help'}
                placeholder="081234567890"
                className={`mt-1 min-h-11 w-full rounded-lg border px-3 text-base text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D] sm:text-sm ${fieldErrors.phone ? 'border-rose-400 bg-rose-50/40' : 'border-[#D9DFD9]'}`}
              />
              <p id="application-phone-help" className="mt-1 text-xs text-[#626A6C]">{WHATSAPP_HELP} Nomor ini juga memperbarui kontak akun Anda.</p>
              {fieldErrors.phone && <p id="application-phone-error" className="mt-1 text-sm font-medium text-[#991B1B]">{fieldErrors.phone}</p>}
            </div>

            {/* Nama Kegiatan */}
            <div>
              <label htmlFor="eventName" className="block text-xs font-bold text-[#17191B]">
                Nama Acara / Kegiatan <span className="text-rose-600">*</span>
              </label>
              <input
                id="eventName"
                aria-invalid={Boolean(fieldErrors.eventName)}
                aria-describedby={fieldErrors.eventName ? 'eventName-error' : undefined}
                type="text"
                value={form.eventName}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, eventName: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, eventName: '' }));
                }}
                placeholder="Contoh: Seminar Nasional Rekayasa Perangkat Lunak 2026"
                className={`mt-1 min-h-11 sm:h-9 w-full rounded-lg border px-3 text-base sm:text-sm text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D] ${
                  fieldErrors.eventName ? 'border-rose-400 bg-rose-50/40' : 'border-[#D9DFD9]'
                }`}
              />
              {fieldErrors.eventName && (
                <p id="eventName-error" className="mt-1 text-sm font-medium text-[#991B1B]">{fieldErrors.eventName}</p>
              )}
            </div>

            {/* Deskripsi Kegiatan */}
            <div>
              <label htmlFor="eventDescription" className="block text-xs font-bold text-[#17191B]">
                Deskripsi / Tujuan Kegiatan (Opsional)
              </label>
              <textarea
                id="eventDescription"
                rows={2}
                value={form.eventDescription}
                onChange={(e) => setForm((prev) => ({ ...prev, eventDescription: e.target.value }))}
                placeholder="Jelaskan secara singkat rangkaian acara dan perlengkapan yang akan dibawa..."
                className="mt-1 w-full rounded-lg border border-[#D9DFD9] px-3 py-2 text-base sm:text-sm text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D]"
              />
            </div>

            {/* Waktu Mulai & Selesai (WIB) */}
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="startsAt" className="block text-xs font-bold text-[#17191B]">
                  Waktu Mulai (WIB) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="startsAt"
                  aria-invalid={Boolean(fieldErrors.startsAt)}
                  aria-describedby={fieldErrors.startsAt ? 'startsAt-error' : undefined}
                  type="datetime-local"
                  style={{ minWidth: 0 }}
                  value={form.startsAt}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, startsAt: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, startsAt: '' }));
                  }}
                  className={`mt-1 min-h-11 sm:h-9 w-full rounded-lg border px-3 text-base sm:text-sm text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D] ${
                    fieldErrors.startsAt ? 'border-rose-400 bg-rose-50/40' : 'border-[#D9DFD9]'
                  }`}
                />
                {fieldErrors.startsAt && (
                  <p id="startsAt-error" className="mt-1 text-sm font-medium text-[#991B1B]">{fieldErrors.startsAt}</p>
                )}
              </div>

              <div>
                <label htmlFor="endsAt" className="block text-xs font-bold text-[#17191B]">
                  Waktu Selesai (WIB) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="endsAt"
                  aria-invalid={Boolean(fieldErrors.endsAt)}
                  aria-describedby={fieldErrors.endsAt ? 'endsAt-error' : undefined}
                  type="datetime-local"
                  style={{ minWidth: 0 }}
                  value={form.endsAt}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, endsAt: e.target.value }));
                    setFieldErrors((prev) => ({ ...prev, endsAt: '' }));
                  }}
                  className={`mt-1 min-h-11 sm:h-9 w-full rounded-lg border px-3 text-base sm:text-sm text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D] ${
                    fieldErrors.endsAt ? 'border-rose-400 bg-rose-50/40' : 'border-[#D9DFD9]'
                  }`}
                />
                {fieldErrors.endsAt && (
                  <p id="endsAt-error" className="mt-1 text-sm font-medium text-[#991B1B]">{fieldErrors.endsAt}</p>
                )}
              </div>
            </div>

            {availabilityStatus !== 'idle' && (
              <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-[#D9DFD9] bg-[#F4F5F2] p-2.5 text-sm">
                {availabilityStatus === 'checking' && 'Memeriksa ketersediaan jadwal…'}
                {availabilityStatus === 'available' && 'Slot jadwal kosong dan siap diajukan.'}
                {availabilityStatus === 'conflict' && 'Waktu yang dipilih bertabrakan dengan agenda atau blokir pemeliharaan lain.'}
                {availabilityStatus === 'error' && (
                  <>
                    <span>Jadwal belum dapat diperiksa.</span>
                    <button type="button" className="min-h-11 font-semibold underline" onClick={() => setAvailabilityRetry((value) => value + 1)}>
                      Periksa ulang jadwal
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Jumlah Peserta */}
            <div>
              <label htmlFor="attendeeCount" className="block text-xs font-bold text-[#17191B]">
                Perkiraan Jumlah Peserta (Orang)
              </label>
              <input
                id="attendeeCount"
                aria-invalid={Boolean(fieldErrors.attendeeCount)}
                aria-describedby={fieldErrors.attendeeCount ? 'attendeeCount-error' : undefined}
                type="number"
                min="1"
                max={selectedBuilding?.capacity || 2000}
                value={form.attendeeCount}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, attendeeCount: e.target.value }));
                  setFieldErrors((prev) => ({ ...prev, attendeeCount: '' }));
                }}
                placeholder={selectedBuilding?.capacity ? `Maks. ${selectedBuilding.capacity} orang` : '100'}
                className={`mt-1 min-h-11 sm:h-9 w-full max-w-xs rounded-lg border px-3 text-base sm:text-sm text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D] ${
                  fieldErrors.attendeeCount ? 'border-rose-400 bg-rose-50/40' : 'border-[#D9DFD9]'
                }`}
              />
              {fieldErrors.attendeeCount && (
                <p id="attendeeCount-error" className="mt-1 text-sm font-medium text-[#991B1B]">{fieldErrors.attendeeCount}</p>
              )}
            </div>

            {/* Fasilitas Tambahan */}
            {(selectedBuilding.facilities || []).length > 0 && (
              <div className="border-t border-[#E1E5E1] pt-3">
                <p className="text-xs font-bold text-[#17191B]">Fasilitas Ruang yang Dibutuhkan</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {selectedBuilding.facilities.map((facRel) => {
                    const facId = facRel.facilityId || facRel.id;
                    const facName = facRel.facility?.name || facRel.name;
                    const checked = requestedFacilityIds.includes(facId);
                    return (
                      <label
                        key={facId}
                        className={`flex items-center gap-2 rounded-lg border p-2.5 text-xs transition-colors ${
                          checked
                            ? 'border-[#245C4D] bg-[#E8F2EE]/30 font-semibold text-[#17191B]'
                            : 'border-[#D9DFD9] bg-white text-[#505759] hover:bg-[#F4F5F2]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setRequestedFacilityIds((prev) => [...prev, facId]);
                            } else {
                              setRequestedFacilityIds((prev) => prev.filter((id) => id !== facId));
                            }
                          }}
                          className="h-4 w-4 rounded border-[#D9DFD9] text-[#245C4D] focus:ring-[#245C4D]"
                        />
                        <span>{facName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Upload PDF Proposal (Khusus Mahasiswa) */}
            {userCategory === 'MAHASISWA' && (
              <div className="border-t border-[#E1E5E1] pt-3">
                <p className="text-xs font-bold text-[#17191B]">
                  Surat Permohonan / Proposal Kegiatan (PDF) <span className="text-rose-600">*</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#626A6C]">
                  Wajib bertanda tangan ketua pelaksana / pembina organisasi (Maksimal 5 MB).
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="sr-only"
                />

                {documentName ? (
                  <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#B9DEC9] bg-[#E8F6EE] p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <FileCheck size={18} className="text-[#166534]" />
                      <div>
                        <p className="font-bold text-[#17191B]">{documentName}</p>
                        <p className="text-[11px] text-[#166534]">Berkas PDF siap dikirim</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDocumentName('');
                        setDocumentFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="rounded-lg p-1 text-[#991B1B] hover:bg-[#FEE2E2]"
                      aria-label="Hapus berkas"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D9DFD9] bg-[#F8F9F7] p-4 text-center transition-colors hover:border-[#245C4D] hover:bg-white"
                  >
                    <UploadCloud size={22} className="text-[#245C4D]" />
                    <p className="mt-1.5 text-xs font-bold text-[#17191B]">
                      Klik untuk memilih berkas PDF
                    </p>
                    <p className="text-[11px] text-[#626A6C]">Format .PDF maksimal 5 MB</p>
                  </div>
                )}
              </div>
            )}

            {/* Rental Rate Quote Box (Khusus Umum / Rental) */}
            {isRental && (
              <div className="rounded-xl border border-[#E9D7A7] bg-[#FBF4E2] p-3.5 text-xs text-[#854D0E]">
                <p className="font-bold">Estimasi Tarif Sewa BLU Polinela</p>
                {rentalRate ? (
                  <p className="mt-1 font-mono text-sm font-extrabold text-[#17191B]">
                    {formatCurrencyAmount(rentalRate.amount, rentalRate.currency)} /{' '}
                    {rentalRate.unit || 'kegiatan'}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px]">
                    Isi waktu mulai dan selesai di atas untuk menghitung estimasi tarif sewa resmi.
                  </p>
                )}
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[#E1E5E1] pt-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-11 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#505759] hover:bg-[#F4F5F2]"
              >
                <ArrowLeft size={13} />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (validateStep2()) {
                    setStep(3);
                  } else {
                    requestAnimationFrame(() => errorRef.current?.focus());
                  }
                }}
                className="inline-flex min-h-11 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
              >
                <span>Lanjut ke Peninjauan</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </section>

          {/* Right Column: Selected Building Info (4 cols) */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
              <div className="flex items-center gap-2 border-b border-[#E1E5E1] pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
                  <Building2 size={14} />
                </span>
                <h3 className="text-sm font-bold text-[#17191B]">{selectedBuilding.name}</h3>
              </div>

              <div className="mt-3 space-y-2 text-xs text-[#505759]">
                <p className="flex items-center gap-1.5">
                  <Users size={12} className="text-[#245C4D]" />
                  <span>Kapasitas: <strong>{selectedBuilding.capacity ? `${selectedBuilding.capacity} orang` : 'Fleksibel'}</strong></span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Layers size={12} className="text-[#245C4D]" />
                  <span>Fasilitas: <strong>{(selectedBuilding.facilities || []).length} jenis terdata</strong></span>
                </p>
                <p className="flex items-center gap-1.5">
                  <ShieldCheck size={12} className="text-[#245C4D]" />
                  <span>Skema: <strong>{isRental ? 'Penyewaan Umum (BLU)' : 'Peminjaman Internal'}</strong></span>
                </p>
              </div>

              <div className="mt-4 border-t border-[#E1E5E1] pt-3">
                <Link
                  href={`/jadwal?gedung=${encodeURIComponent(selectedBuilding.id)}`}
                  target="_blank"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-[#F8F9F7] py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <CalendarDays size={13} className="text-[#245C4D]" />
                  <span>Buka Kalender Gedung Ini</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 3: TINJAU & KONFIRMASI */}
      {selectedBuilding && step === 3 && (
        <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-6">
          <div className="border-b border-[#E1E5E1] pb-3">
            <h2 className="text-sm font-bold text-[#17191B]">Tinjau dan Konfirmasi Pengajuan</h2>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Pastikan seluruh rincian kegiatan dan jadwal telah sesuai sebelum mengirim permohonan.
            </p>
          </div>

          <dl className="grid gap-3 rounded-xl bg-[#F8F9F7] p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Nomor WhatsApp</dt>
              <dd className="mt-0.5 font-semibold text-[#17191B]">{normalizeWhatsApp(phone) || 'Belum dilengkapi'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Email Pemohon</dt>
              <dd className="mt-0.5 break-all font-semibold text-[#17191B]">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Gedung</dt>
              <dd className="mt-0.5 font-bold text-[#17191B]">{selectedBuilding.name}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Skema Layanan</dt>
              <dd className="mt-0.5 font-bold text-[#245C4D]">
                {isRental ? 'Penyewaan Umum (BLU)' : 'Peminjaman Internal'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Nama Kegiatan</dt>
              <dd className="mt-0.5 font-bold text-[#17191B]">{form.eventName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Mulai (WIB)</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#17191B]">
                {formatDateTime(localDateTimeToIso(form.startsAt))} WIB
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Selesai (WIB)</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#17191B]">
                {formatDateTime(localDateTimeToIso(form.endsAt))} WIB
              </dd>
            </div>
            {form.attendeeCount && (
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Peserta</dt>
                <dd className="mt-0.5 font-semibold text-[#17191B]">{form.attendeeCount} orang</dd>
              </div>
            )}
            {documentName && (
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">Berkas PDF</dt>
                <dd className="mt-0.5 font-semibold text-[#166534]">{documentName}</dd>
              </div>
            )}
            {rentalRate && (
              <div className="sm:col-span-2">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#854D0E]">Estimasi Tagihan BLU</dt>
                <dd className="mt-0.5 font-mono font-bold text-[#854D0E]">
                  {formatCurrencyAmount(rentalRate.amount, rentalRate.currency)}
                </dd>
              </div>
            )}
          </dl>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#D9DFD9] bg-white p-3 text-xs text-[#3B4042]">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#D9DFD9] text-[#245C4D] focus:ring-[#245C4D]"
            />
            <span>
              Saya menyatakan bahwa rincian kegiatan ini benar dan setuju untuk mematuhi tata tertib penggunaan gedung serta prosedur resmi Politeknik Negeri Lampung.
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[#E1E5E1] pt-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={submitting || Boolean(draftProgress)}
              className="inline-flex min-h-11 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#505759] hover:bg-[#F4F5F2] disabled:opacity-50"
            >
              <ArrowLeft size={13} />
              <span>Kembali Mengubah</span>
            </button>

            <button
              type="button"
              onClick={handleFinalSubmit}
              disabled={!agreeTerms || submitting || rentalUnavailable}
              className="inline-flex min-h-11 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Clock size={13} className="animate-spin" />
                  <span>Mengirim Pengajuan…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={13} />
                  <span>Kirim Pengajuan Sekarang</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

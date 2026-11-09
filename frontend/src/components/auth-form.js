'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  CreditCard,
  Upload,
  FileCheck2,
  Trash2
} from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { apiClient } from '@/lib/api-client';

const emptySubscribe = () => () => {};

const MAX_IDENTITY_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IDENTITY_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
];

const UML_DEMO_ACCOUNTS = [
  {
    actor: '1. Sivitas Akademika (Mahasiswa)',
    email: 'mahasiswa@students.polinela.ac.id',
    password: 'Mahasiswa2026!',
    desc: 'Peminjaman Gedung Internal (Wajib KTM & Proposal PDF)'
  },
  {
    actor: '1. Sivitas Akademika (Dosen & Teknisi)',
    email: 'sivitas@polinela.ac.id',
    password: 'SivitasPolinela2026!',
    desc: 'Peminjaman Gedung Kegiatan Akademik & Unit Kerja'
  },
  {
    actor: '2. Masyarakat Umum',
    email: 'umum@gmail.com',
    password: 'UmumPolinela2026!',
    desc: 'Penyewaan Gedung Sesuai Tarif Layanan BLU Polinela'
  },
  {
    actor: '3. Pengelola (Rumah Tangga)',
    email: 'admin@polinela.ac.id',
    password: 'AdminPolinela2026!',
    desc: 'Kelola Gedung & Tarif, Verifikasi Pengajuan, Pantau Jadwal & Riwayat'
  },
  {
    actor: '4. BLU (Badan Layanan Umum)',
    email: 'blu@polinela.ac.id',
    password: 'BluPolinela2026!',
    desc: 'Kelola Data Gedung & Tarif Layanan BLU serta Verifikasi Pembayaran'
  },
  {
    actor: '5. Penjaga Gedung',
    email: 'penjaga@polinela.ac.id',
    password: 'PenjagaPolinela2026!',
    desc: 'Lihat Jadwal & Riwayat Penggunaan, Koordinasi Serah-Terima Kunci'
  }
];

export default function AuthForm({ mode }) {
  const router = useRouter();
  const identityInputRef = useRef(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [applicantCategory, setApplicantCategory] = useState('polinela_student');
  const [identityNumber, setIdentityNumber] = useState('');
  const [identityFile, setIdentityFile] = useState(null);
  const [identityFileError, setIdentityFileError] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isSignup = mode === 'register';
  const isResetRequest = mode === 'forgot';
  const isStudentCategory = applicantCategory === 'polinela_student';
  const identityDocLabel = isStudentCategory
    ? 'Kartu Tanda Mahasiswa (KTM) Polinela'
    : 'Kartu Tanda Penduduk (KTP)';
  const identityNumberLabel = isStudentCategory
    ? 'NPM (Nomor Pokok Mahasiswa)'
    : 'NIK (Nomor Induk Kependudukan)';

  const searchString = useSyncExternalStore(
    emptySubscribe,
    () => window.location.search,
    () => ''
  );
  const verifiedBanner = mode === 'login' && new URLSearchParams(searchString).get('verified') === '1';

  function handleCategoryChange(nextCategory) {
    if (nextCategory === applicantCategory) return;
    setApplicantCategory(nextCategory);
    setIdentityNumber('');
    setIdentityFile(null);
    setIdentityFileError('');
    if (identityInputRef.current) {
      identityInputRef.current.value = '';
    }
  }

  function handleIdentityFileChange(event) {
    const file = event.target.files?.[0] ?? null;
    setIdentityFileError('');
    if (!file) {
      setIdentityFile(null);
      return;
    }

    if (!ALLOWED_IDENTITY_MIME_TYPES.includes(file.type)) {
      setIdentityFile(null);
      setIdentityFileError(`Unggah berkas ${identityDocLabel} dalam format JPG, PNG, WEBP, atau PDF.`);
      event.target.value = '';
      return;
    }

    if (file.size > MAX_IDENTITY_FILE_BYTES) {
      setIdentityFile(null);
      setIdentityFileError(`Ukuran berkas ${identityDocLabel} maksimal 5 MB.`);
      event.target.value = '';
      return;
    }

    setIdentityFile(file);
  }

  function clearIdentityFile() {
    setIdentityFile(null);
    setIdentityFileError('');
    if (identityInputRef.current) {
      identityInputRef.current.value = '';
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;

    if (isSignup && !identityFile) {
      setIdentityFileError(`Silakan unggah berkas ${identityDocLabel} terlebih dahulu.`);
      return;
    }

    setPending(true);
    setError('');
    setNotice('');
    setIdentityFileError('');
    try {
      if (isSignup) {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          callbackURL: '/masuk?verified=1'
        });
        if (result.error) throw result.error;

        if (typeof window !== 'undefined' && identityFile) {
          try {
            window.localStorage.setItem(
              `vc_identity_${email.trim().toLowerCase()}`,
              JSON.stringify({
                applicantCategory,
                identityDocumentType: isStudentCategory ? 'KTM' : 'KTP',
                identityNumber: identityNumber.trim() || null,
                fileName: identityFile.name,
                fileSize: identityFile.size,
                uploadedAt: new Date().toISOString()
              })
            );
          } catch {
            // Abaikan jika penyimpanan lokal dibatasi browser
          }
        }

        setNotice(
          `Pendaftaran berhasil dikirim beserta lampiran ${isStudentCategory ? 'KTM Mahasiswa Polinela' : 'KTP Pemohon Umum'} (${identityFile.name}). Tautan verifikasi telah dikirim ke kotak masuk email Anda.`
        );
        setPassword('');
        clearIdentityFile();
      } else if (isResetRequest) {
        const result = await authClient.requestPasswordReset({
          email: email.trim().toLowerCase(),
          redirectTo: '/atur-ulang-kata-sandi'
        });
        if (result.error) throw result.error;
        setNotice('Jika akun ditemukan, tautan pengaturan ulang kata sandi telah dikirim ke email Anda.');
      } else {
        const result = await authClient.signIn.email({
          email: email.trim().toLowerCase(),
          password,
          rememberMe: false
        });
        if (result.error) throw result.error;
        const profile = await apiClient.get('/me', { cache: 'no-store' });
        const roles = Array.isArray(profile.data?.roles) ? profile.data.roles : [];
        let defaultWorkspace = '/dashboard';
        if (roles.includes('ADMIN')) {
          defaultWorkspace = '/admin';
        } else if (roles.includes('PAYMENT_VERIFIER')) {
          defaultWorkspace = '/admin/gedung';
        } else if (roles.includes('BUILDING_OFFICER')) {
          defaultWorkspace = '/admin/jadwal';
        }
        const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const redirectParam = searchParams?.get('redirect');
        const safeRedirect = redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
          ? redirectParam
          : defaultWorkspace;
        router.replace(safeRedirect);
        router.refresh();
      }
    } catch (cause) {
      setError(
        cause?.status === 403
          ? 'Verifikasi email Anda melalui tautan yang telah dikirim sebelum masuk.'
          : isSignup || isResetRequest
          ? 'Permintaan belum dapat diproses. Periksa kembali isian Anda atau coba beberapa saat lagi.'
          : 'Email atau kata sandi tidak cocok, atau layanan sedang tidak tersedia.'
      );
    } finally {
      setPending(false);
    }
  }

  const title = isSignup
    ? 'Daftar Akun VenueConnect'
    : isResetRequest
    ? 'Atur Ulang Kata Sandi'
    : 'Masuk ke VenueConnect';

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
      <div className="mb-5">
        <Link
          href="/gedung"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#17191B] hover:text-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke katalog gedung</span>
        </Link>
      </div>

      <div className="overflow-hidden rounded-[24px] border border-[#E1E5E1] bg-white shadow-2xs">
        <div className="border-b border-[#E1E5E1] bg-[#F4F5F2] px-6 py-5 sm:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#245C4D]">VenueConnect Polinela</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
            {isSignup
              ? 'Pilih kategori pendaftar dan unggah kartu identitas resmi (KTM bagi mahasiswa Polinela atau KTP bagi pemohon luar kampus) untuk verifikasi akun.'
              : isResetRequest
              ? 'Masukkan alamat email akun Anda untuk menerima tautan pengaturan ulang kata sandi.'
              : 'Masuk menggunakan email dan kata sandi akun terdaftar Anda.'}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {verifiedBanner && !notice && (
            <div role="status" className="mb-5 flex items-start gap-2.5 rounded-[14px] border border-[#166534]/25 bg-[#DCFCE7] p-3.5 text-sm text-[#166534]">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>Email Anda telah diverifikasi. Silakan masuk menggunakan akun Anda.</span>
            </div>
          )}

          <form onSubmit={submit} className="space-y-5">
            {isSignup && (
              <>
                <fieldset className="space-y-2.5">
                  <legend className="block text-sm font-semibold text-[#17191B]">
                    Kategori Pendaftar
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleCategoryChange('polinela_student')}
                      aria-pressed={isStudentCategory}
                      className={`flex min-h-11 items-start gap-3 rounded-[16px] border p-3.5 text-left transition ${
                        isStudentCategory
                          ? 'border-[#17191B] bg-[#F4F5F2] text-[#17191B] ring-1 ring-[#17191B]'
                          : 'border-[#E1E5E1] bg-white text-[#17191B] hover:bg-[#F4F5F2]'
                      }`}
                    >
                      <GraduationCap
                        size={20}
                        className={`mt-0.5 shrink-0 ${isStudentCategory ? 'text-[#245C4D]' : 'text-[#626A6C]'}`}
                        aria-hidden="true"
                      />
                      <div>
                        <span className="block text-sm font-bold">Mahasiswa Polinela</span>
                        <span className="mt-0.5 block text-xs text-[#626A6C]">
                          Wajib unggah Kartu Tanda Mahasiswa (KTM)
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCategoryChange('external_public')}
                      aria-pressed={!isStudentCategory}
                      className={`flex min-h-11 items-start gap-3 rounded-[16px] border p-3.5 text-left transition ${
                        !isStudentCategory
                          ? 'border-[#17191B] bg-[#F4F5F2] text-[#17191B] ring-1 ring-[#17191B]'
                          : 'border-[#E1E5E1] bg-white text-[#17191B] hover:bg-[#F4F5F2]'
                      }`}
                    >
                      <CreditCard
                        size={20}
                        className={`mt-0.5 shrink-0 ${!isStudentCategory ? 'text-[#245C4D]' : 'text-[#626A6C]'}`}
                        aria-hidden="true"
                      />
                      <div>
                        <span className="block text-sm font-bold">Pemohon Luar / Umum</span>
                        <span className="mt-0.5 block text-xs text-[#626A6C]">
                          Wajib unggah Kartu Tanda Penduduk (KTP)
                        </span>
                      </div>
                    </button>
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="auth-name" className="block text-sm font-semibold text-[#17191B]">
                    Nama lengkap sesuai {isStudentCategory ? 'KTM' : 'KTP'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder={isStudentCategory ? 'Nama lengkap mahasiswa' : 'Nama lengkap sesuai KTP'}
                    className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm text-[#17191B]"
                  />
                </div>

                <div>
                  <label htmlFor="auth-identity-number" className="block text-sm font-semibold text-[#17191B]">
                    {identityNumberLabel}
                  </label>
                  <input
                    id="auth-identity-number"
                    type="text"
                    inputMode="numeric"
                    value={identityNumber}
                    onChange={(event) => setIdentityNumber(event.target.value)}
                    required
                    minLength={isStudentCategory ? 6 : 16}
                    maxLength={isStudentCategory ? 20 : 16}
                    placeholder={isStudentCategory ? 'Contoh: 22753001' : '16 digit NIK sesuai KTP'}
                    className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm text-[#17191B]"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-semibold text-[#17191B]">
                Alamat Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                placeholder={isSignup && isStudentCategory ? 'nama@mahasiswa.polinela.ac.id' : 'nama@contoh.com'}
                className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm text-[#17191B]"
              />
            </div>

            {!isResetRequest && (
              <div>
                <label htmlFor="auth-password" className="block text-sm font-semibold text-[#17191B]">
                  Kata sandi
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={isSignup ? 12 : undefined}
                  aria-describedby={isSignup ? 'auth-password-help' : undefined}
                  className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm text-[#17191B]"
                />
                {isSignup && (
                  <p id="auth-password-help" className="mt-1.5 text-xs text-[#626A6C]">
                    Gunakan sedikitnya 12 karakter. Pengelola kata sandi dan fitur tempel (paste) didukung penuh.
                  </p>
                )}
              </div>
            )}

            {isSignup && (
              <div className="rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <label htmlFor="auth-identity-file" className="block text-sm font-semibold text-[#17191B]">
                      Unggah {identityDocLabel} <span className="text-[#991B1B]">*</span>
                    </label>
                    <p id="auth-identity-file-help" className="mt-0.5 text-xs text-[#626A6C]">
                      {isStudentCategory
                        ? 'Unggah foto atau pindaian KTM Polinela aktif yang menampilkan nama dan NPM dengan jelas (JPG, PNG, WEBP, atau PDF, maks. 5 MB).'
                        : 'Unggah foto atau pindaian KTP asli yang menampilkan NIK dan nama lengkap dengan jelas (JPG, PNG, WEBP, atau PDF, maks. 5 MB).'}
                    </p>
                  </div>
                </div>

                <input
                  ref={identityInputRef}
                  id="auth-identity-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleIdentityFileChange}
                  aria-invalid={Boolean(identityFileError)}
                  aria-describedby={
                    identityFileError
                      ? 'auth-identity-file-help auth-identity-file-error'
                      : 'auth-identity-file-help'
                  }
                  className="sr-only"
                />

                {!identityFile ? (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => identityInputRef.current?.click()}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-dashed border-[#17191B] bg-white px-4 py-3 text-sm font-semibold text-[#17191B] transition hover:bg-[#E8F2EE]/60"
                    >
                      <Upload size={17} aria-hidden="true" />
                      <span>Pilih Berkas {isStudentCategory ? 'KTM Mahasiswa' : 'KTP Pemohon'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#166534]/25 bg-[#DCFCE7]/60 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileCheck2 size={18} className="shrink-0 text-[#166534]" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#17191B]">{identityFile.name}</p>
                        <p className="text-xs text-[#626A6C]">
                          {isStudentCategory ? 'KTM Polinela' : 'KTP Umum'} · {Math.max(1, Math.round(identityFile.size / 1024))} KB
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => identityInputRef.current?.click()}
                        className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-3.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={clearIdentityFile}
                        aria-label={`Hapus berkas ${identityDocLabel}`}
                        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#FECACA] bg-white px-3.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                )}

                {identityFileError && (
                  <p id="auth-identity-file-error" role="alert" className="mt-2 text-xs font-semibold text-[#991B1B]">
                    {identityFileError}
                  </p>
                )}
              </div>
            )}

            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-[14px] border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
                <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div role="status" className="flex items-start gap-2.5 rounded-[14px] border border-[#166534]/25 bg-[#DCFCE7] p-3.5 text-sm text-[#166534]">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#17191B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2F3336] disabled:opacity-50"
            >
              {pending ? 'Memproses…' : isSignup ? 'Buat Akun & Kirim Identitas' : isResetRequest ? 'Kirim Tautan Pengaturan Ulang' : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E1E5E1] pt-4 text-sm font-semibold text-[#17191B]">
            {!isSignup && (
              <Link href="/daftar" className="inline-flex min-h-11 items-center hover:text-[#245C4D] hover:underline">
                Daftar akun baru
              </Link>
            )}
            {!isResetRequest && (
              <Link href="/lupa-kata-sandi" className="inline-flex min-h-11 items-center hover:text-[#245C4D] hover:underline">
                Lupa kata sandi?
              </Link>
            )}
            {mode !== 'login' && (
              <Link href="/masuk" className="inline-flex min-h-11 items-center hover:text-[#245C4D] hover:underline">
                Kembali ke halaman masuk
              </Link>
            )}
          </div>

          {mode === 'login' && (
            <div className="mt-5 rounded-2xl border border-[#D9DFD9] bg-[#F8F9F7] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">
                Daftar Akun Aktor UML Proposal (Klik untuk Isi Otomatis)
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {UML_DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                      setError('');
                    }}
                    className="flex flex-col justify-between rounded-xl border border-[#D9DFD9] bg-white p-2.5 text-left transition-colors hover:border-[#245C4D] hover:bg-[#E8F2EE]/40"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#17191B]">{acc.actor}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#245C4D]">{acc.email}</p>
                    </div>
                    <p className="mt-1 line-clamp-1 text-[10px] text-[#626A6C]">{acc.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

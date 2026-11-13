'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { loginDestination } from '@/lib/auth-navigation.mjs';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { apiClient } from '@/lib/api-client';
import { normalizeWhatsApp, WHATSAPP_HELP, WHATSAPP_ERROR } from '@/lib/whatsapp.mjs';
import { IDENTITY_CATEGORIES, identityFileError } from '@/lib/identity-document.mjs';

const emptySubscribe = () => () => {};

export default function AuthForm({ mode }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('MAHASISWA');
  const [identityFile, setIdentityFile] = useState(null);
  const [identityError, setIdentityError] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isSignup = mode === 'register';
  const isResetRequest = mode === 'forgot';
  const searchString = useSyncExternalStore(
    emptySubscribe,
    () => window.location.search,
    () => ''
  );
  const verifiedBanner = mode === 'login' && new URLSearchParams(searchString).get('verified') === '1';

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    if (isSignup && !normalizeWhatsApp(phone)) {
      setError(WHATSAPP_ERROR);
      return;
    }
    if (isSignup) {
      const fileError = identityFileError(identityFile);
      setIdentityError(fileError);
      if (fileError) {
        setError('Berkas identitas wajib diunggah untuk mendaftar.');
        return;
      }
      if (category !== 'UMUM' && !/^[^@\s]+@(?:[a-z0-9-]+\.)*polinela\.ac\.id$/i.test(email.trim())) {
        setError('Mahasiswa dan dosen/pegawai wajib menggunakan email institusi Polinela.');
        return;
      }
    }

    setPending(true);
    setError('');
    setNotice('');
    try {
      if (isSignup) {
        const body = new FormData();
        body.append('name', name.trim());
        body.append('email', email.trim().toLowerCase());
        body.append('phone', normalizeWhatsApp(phone));
        body.append('password', password);
        body.append('category', category);
        body.append('file', identityFile);
        const response = await fetch('/api/v1/registrations', { method: 'POST', body });
        const result = await response.json();
        if (!response.ok || !result.success) throw Object.assign(new Error(result.error?.message || 'Pendaftaran belum dapat diproses.'), { status: response.status, registration: true });

        try {
          window.localStorage.removeItem(`vc_identity_${email.trim().toLowerCase()}`);
        } catch { /* Browser storage may be unavailable. */ }
        setNotice(result.data?.verificationEmailSent === false
          ? 'Akun dan berkas identitas sudah tersimpan, tetapi email verifikasi belum terkirim. Coba masuk untuk meminta tautan verifikasi kembali. Jangan mendaftar ulang.'
          : 'Pendaftaran diterima. Jika email belum terdaftar, akun dan berkas identitas Anda telah disimpan. Periksa email untuk verifikasi, lalu masuk dan pantau pemeriksaan di Profil & Identitas. Akses internal berlaku setelah disetujui pengelola.');
        setPassword('');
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

        let roles = [];
        try {
          const profile = await apiClient.get('/me', { cache: 'no-store' });
          roles = Array.isArray(profile.data?.roles) ? profile.data.roles : [];
        } catch {
          roles = [];
        }

        const redirect = new URLSearchParams(window.location.search).get('redirect');
        router.replace(loginDestination(redirect, roles));
        router.refresh();
      }
    } catch (cause) {
      setError(
        cause?.registration
          ? cause.message
          : cause?.status === 403
          ? 'Verifikasi email Anda melalui tautan yang telah dikirim sebelum masuk.'
          : cause?.status === 429
          ? 'Terlalu banyak percobaan masuk dalam waktu singkat. Silakan tunggu sebentar lalu coba lagi.'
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
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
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
              ? 'Lengkapi email, nomor WhatsApp, dan identitas sesuai kategori. Mahasiswa wajib mengunggah KTM. Setelah mendaftar, verifikasi email dan tunggu pemeriksaan identitas oleh pengelola.'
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

          {isSignup && <p className="mb-5 text-sm text-[#626A6C]">Baca <Link href="/privasi" className="font-semibold underline">informasi penggunaan data</Link> sebelum mendaftar.</p>}

          <form onSubmit={submit} className="space-y-5">
            {isSignup && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-semibold text-[#17191B]">
                    Nama lengkap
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
                    placeholder="Nama lengkap Anda"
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
                placeholder={'nama@contoh.com'}
                className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm text-[#17191B]"
              />
            </div>

            {isSignup && (
              <div>
                <label htmlFor="auth-phone" className="block text-sm font-semibold text-[#17191B]">
                  Nomor WhatsApp (wajib)
                </label>
                <input
                  id="auth-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    if (error === WHATSAPP_ERROR) setError('');
                  }}
                  required
                  maxLength={40}
                  aria-invalid={error === WHATSAPP_ERROR}
                  aria-describedby={error === WHATSAPP_ERROR ? 'auth-phone-help auth-error' : 'auth-phone-help'}
                  placeholder="081234567890"
                  className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 py-2.5 text-base text-[#17191B] sm:text-sm"
                />
                <p id="auth-phone-help" className="mt-1.5 text-xs text-[#626A6C]">{WHATSAPP_HELP}</p>
              </div>
            )}

            {isSignup && (
              <>
                <div>
                  <label htmlFor="auth-category" className="block text-sm font-semibold text-[#17191B]">Kategori pendaftar (wajib)</label>
                  <select id="auth-category" value={category} disabled={pending} onChange={(event) => {
                    setCategory(event.target.value);
                    setIdentityFile(null);
                    setIdentityError('');
                    setError('');
                  }} aria-describedby="auth-category-help" className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-4 text-sm text-[#17191B]">
                    {Object.entries(IDENTITY_CATEGORIES).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
                  </select>
                  <p id="auth-category-help" className="mt-1.5 text-xs text-[#626A6C]">Mahasiswa dan dosen/pegawai menggunakan email institusi Polinela. Kategori diverifikasi oleh pengelola.</p>
                </div>
                <div>
                  <label htmlFor="auth-identity" className="block text-sm font-semibold text-[#17191B]">{IDENTITY_CATEGORIES[category].document} (wajib)</label>
                  <input
                    key={category}
                    id="auth-identity"
                    name="file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    required
                    disabled={pending}
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      setIdentityFile(file);
                      setIdentityError(identityFileError(file));
                      setError('');
                    }}
                    aria-invalid={Boolean(identityError)}
                    aria-describedby={identityError ? 'auth-identity-help auth-identity-error' : 'auth-identity-help'}
                    className="mt-1.5 block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-[#E1E5E1] file:px-3"
                  />
                  <p id="auth-identity-help" className="mt-1.5 text-xs text-[#626A6C]">PDF, JPG, atau PNG, maksimal 5 MB. Berkas tersimpan privat dan hanya dapat diakses Anda serta ADMIN pemeriksa. Unggah hanya identitas yang diminta.</p>
                  {identityError && <p id="auth-identity-error" className="mt-1.5 text-sm text-[#991B1B]">{identityError}</p>}
                </div>
              </>
            )}

            {!isResetRequest && (
              <div>
                <label htmlFor="auth-password" className="block text-sm font-semibold text-[#17191B]">
                  Kata sandi
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={isSignup ? 12 : undefined}
                    maxLength={isSignup ? 128 : undefined}
                    aria-describedby={isSignup ? 'auth-password-help' : undefined}
                    className="min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white py-2.5 pl-4 pr-14 text-base sm:text-sm text-[#17191B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute inset-y-0 right-1 inline-flex min-h-11 w-11 items-center justify-center rounded-[10px] text-[#626A6C] transition-colors hover:bg-[#F4F5F2] hover:text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D]"
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                {isSignup && (
                  <p id="auth-password-help" className="mt-1.5 text-xs text-[#626A6C]">
                    Gunakan sedikitnya 12 karakter. Pengelola kata sandi dan fitur tempel (paste) didukung penuh.
                  </p>
                )}
              </div>
            )}

            {error && (
              <div id="auth-error" role="alert" className="flex items-start gap-2.5 rounded-[14px] border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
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
              {pending ? 'Memproses…' : isSignup ? 'Buat Akun & Verifikasi Email' : isResetRequest ? 'Kirim Tautan Pengaturan Ulang' : 'Masuk'}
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
        </div>
      </div>
    </div>
  );
}

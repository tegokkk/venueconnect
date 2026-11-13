'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!token || pending) return;
    setPending(true);
    setError('');
    try {
      const result = await authClient.resetPassword({ token, newPassword: password });
      if (result.error) throw result.error;
      setDone(true);
      setPassword('');
    } catch {
      setError('Tautan tidak berlaku atau kata sandi belum dapat diubah. Silakan minta tautan baru.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">
      <div className="mb-5">
        <Link
          href="/masuk"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#17191B] hover:text-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke halaman masuk</span>
        </Link>
      </div>

      <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 shadow-2xs sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#245C4D]">VenueConnect Polinela</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17191B]">Buat Kata Sandi Baru</h1>

        {!token && (
          <div role="alert" className="mt-5 rounded-[14px] border border-[#991B1B]/25 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
            <p className="font-semibold">Tautan pengaturan ulang kata sandi tidak lengkap atau sudah tidak berlaku.</p>
            <Link
              href="/lupa-kata-sandi"
              className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
            >
              Minta tautan pengaturan ulang baru
            </Link>
          </div>
        )}

        {done ? (
          <div role="status" className="mt-5 rounded-[14px] border border-[#166534]/25 bg-[#DCFCE7] p-4 text-sm text-[#166534]">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Kata sandi berhasil diperbarui.</p>
                <p className="mt-1">Silakan masuk kembali menggunakan kata sandi baru Anda.</p>
              </div>
            </div>
            <Link
              href="/masuk"
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
            >
              Masuk ke Akun
            </Link>
          </div>
        ) : (
          token && (
            <form onSubmit={submit} className="mt-6 space-y-5">
              <div>
                <label htmlFor="new-password" className="block text-sm font-semibold text-[#17191B]">
                  Kata sandi baru
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={12}
                    aria-describedby="new-password-help"
                    className="min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white py-2.5 pl-4 pr-11 text-sm text-[#17191B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute inset-y-0 right-1 my-1 inline-flex w-9 items-center justify-center rounded-[10px] text-[#626A6C] transition-colors hover:bg-[#F4F5F2] hover:text-[#17191B] focus-visible:outline-2 focus-visible:outline-[#245C4D]"
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                <p id="new-password-help" className="mt-1.5 text-xs text-[#626A6C]">
                  Minimal 12 karakter.
                </p>
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2.5 rounded-[14px] border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={pending}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#17191B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:opacity-50"
              >
                {pending ? 'Memproses…' : 'Simpan Kata Sandi Baru'}
              </button>
            </form>
          )
        )}
      </div>
    </div>
  );
}

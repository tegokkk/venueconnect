'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { apiClient } from '@/lib/api-client';
import { IDENTITY_CATEGORIES, identityFileError } from '@/lib/identity-document.mjs';

const statuses = { PENDING: 'Menunggu pemeriksaan', APPROVED: 'Identitas disetujui', REJECTED: 'Perlu perbaikan' };

export default function IdentityVerificationForm({ profile }) {
  const { data, error, isLoading, mutate } = useSWR(['my-identity', profile.id], () => apiClient.get('/me/identity'), { shouldRetryOnError: false });
  const { data: service } = useSWR('public-service-info', () => apiClient.get('/service-info'));
  const [category, setCategory] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const fileRef = useRef(null);
  const record = data?.data;
  const internal = profile.userType === 'INTERNAL';
  const eligibleEmail = /^[^@\s]+@(?:[a-z0-9-]+\.)*polinela\.ac\.id$/i.test(profile.email || '');
  const upgradingPublicIdentity = record?.status === 'APPROVED' && record.requestedCategory === 'UMUM' && eligibleEmail;
  const selectedCategory = category || (upgradingPublicIdentity ? 'MAHASISWA' : record?.requestedCategory) || (eligibleEmail ? 'MAHASISWA' : 'UMUM');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setSubmitError('');
    setMessage('');
    if (identityFileError(file)) {
      setSubmitError(identityFileError(file));
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append('category', selectedCategory);
      body.append('file', file);
      const response = await fetch('/api/v1/me/identity', { method: 'POST', body, signal: AbortSignal.timeout(30_000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unggahan gagal.');
      await mutate(result, { revalidate: false });
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setMessage('Berkas diterima dan tersimpan privat. Pengelola akan memeriksa kategori yang Anda minta.');
    } catch (cause) {
      void mutate();
      setSubmitError(cause.name === 'TimeoutError' ? 'Respons belum diterima. Muat ulang status sebelum mencoba lagi; unggahan mungkin sudah tercatat.' : cause.message || 'Unggahan gagal. Coba lagi.');
    } finally { setBusy(false); }
  }

  return (
    <section aria-labelledby="identity-heading" className="space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 sm:p-6">
      <h2 id="identity-heading" className="text-lg font-bold">Verifikasi Identitas Pendaftar</h2>
      <p className="text-sm text-[#626A6C]">Kategori akun aktif ditetapkan oleh pengelola. Memilih kategori di bawah hanya mengajukan pemeriksaan, bukan memberi akses internal atau hak petugas.</p>
      {isLoading ? <p role="status">Memuat status verifikasi…</p> : error ? (
        <div role="alert"><p>Status belum dapat dimuat.</p><button type="button" onClick={() => mutate()} className="min-h-11 underline">Coba lagi</button></div>
      ) : <>
        {record && <div className="space-y-2 rounded-xl bg-[#F4F5F2] p-4 text-sm">
          <p><strong>{statuses[record.status]}</strong></p>
          <p>Kategori diminta: {IDENTITY_CATEGORIES[record.requestedCategory]?.label}</p>
          {record.status === 'APPROVED' && record.requestedCategory !== 'UMUM' && <p>Masuk kembali untuk memperbarui akses internal.</p>}
          {record.reviewNote && <p className="whitespace-pre-line">Catatan pengelola: {record.reviewNote}</p>}
          <a href={`/api/v1/identity-verifications/${record.id}/document`} className="inline-flex min-h-11 items-center font-semibold underline">Unduh berkas identitas saya</a>
        </div>}
        {internal ? <p className="text-sm text-[#166534]">Akun Anda sudah diotorisasi sebagai sivitas. Perubahan kategori dilakukan melalui pengelola.</p>
        : !service?.data?.identityOpen ? <p className="text-sm">Penerimaan berkas identitas belum dibuka. Tunggu informasi layanan dari pengelola.</p> : (!record || record.status === 'REJECTED' || upgradingPublicIdentity) && (
          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-semibold">Kategori yang diminta
              <select value={selectedCategory} onChange={(e) => { setCategory(e.target.value); setFile(null); if (fileRef.current) fileRef.current.value = ''; }} disabled={busy} className="mt-1 block min-h-11 w-full rounded-lg border border-[#D9DFD9] px-3">
                {Object.entries(IDENTITY_CATEGORIES).filter(([value]) => (eligibleEmail || value === 'UMUM') && (!upgradingPublicIdentity || value !== 'UMUM')).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
              </select>
            </label>
            <label htmlFor="identity-document" className="block text-sm font-semibold">{IDENTITY_CATEGORIES[selectedCategory].document} (wajib)</label>
            <input ref={fileRef} id="identity-document" type="file" required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] || null)} aria-describedby="identity-file-help" className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border file:px-3" />
            <p id="identity-file-help" className="text-xs text-[#626A6C]">PDF, JPG, atau PNG, maksimal 5 MB. Berkas hanya dapat diunduh oleh Anda dan ADMIN pemeriksa. Unggah hanya identitas yang diminta sesuai kategori. Baca <Link href="/privasi" className="underline">informasi penggunaan data</Link>.</p>
            <button disabled={busy} className="min-h-11 rounded-full bg-[#17191B] px-5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Mengunggah…' : record ? 'Kirim Perbaikan Identitas' : 'Kirim untuk Pemeriksaan'}</button>
          </form>
        )}
      </>}
      {submitError && <p role="alert" className="text-sm text-[#991B1B]">{submitError}</p>}
      {message && <p role="status" className="text-sm text-[#166534]">{message}</p>}
    </section>
  );
}

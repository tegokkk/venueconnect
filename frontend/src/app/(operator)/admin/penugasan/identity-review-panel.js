'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { apiClient } from '@/lib/api-client';
import ConfirmDialog from '@/components/ui/confirm-dialog';

const categories = { MAHASISWA: 'Mahasiswa', DOSEN_PEGAWAI: 'Dosen / Pegawai', UMUM: 'Masyarakat Umum' };

export default function IdentityReviewPanel() {
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const { data, error, isLoading, mutate } = useSWR(['identity-queue', status, page], () => apiClient.get(`/admin/identity-verifications?status=${status}&page=${page}&pageSize=10`), { shouldRetryOnError: false });

  async function review() {
    if (!selected || busy || note.trim().length < 6) return;
    setBusy(true);
    setActionError('');
    try {
      await apiClient.post(`/admin/identity-verifications/${selected.row.id}`, { decision: selected.decision, note: note.trim(), version: selected.row.version });
      setMessage(selected.decision === 'APPROVED'
        ? selected.row.requestedCategory === 'UMUM' ? 'Identitas akun umum disetujui.' : 'Identitas disetujui. Pemohon perlu masuk kembali untuk menggunakan akses internal.'
        : 'Catatan perbaikan telah dikirim ke pemohon.');
      setSelected(null);
      await mutate();
    } catch (cause) { setActionError(cause.message || 'Keputusan gagal disimpan.'); }
    finally { setBusy(false); }
  }

  return <section aria-labelledby="identity-queue-heading" className="space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 sm:p-5">
    <h2 id="identity-queue-heading" className="text-lg font-bold">Antrean Verifikasi Identitas Pendaftar</h2>
    <p className="text-sm text-[#626A6C]">Periksa identitas sesuai kategori pendaftar setelah email terverifikasi. Persetujuan akun umum mempertahankan akses umum; persetujuan sivitas memberikan kategori internal tanpa hak petugas.</p>
    <div className="flex flex-wrap items-center gap-3">
      <label className="text-sm">Status <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="min-h-11 rounded-lg border px-3"><option value="PENDING">Menunggu pemeriksaan</option><option value="APPROVED">Disetujui</option><option value="REJECTED">Perlu perbaikan</option></select></label>
      <button type="button" onClick={() => mutate()} className="min-h-11 px-3 underline">Muat ulang</button>
    </div>
    {isLoading ? <p role="status">Memuat antrean…</p> : error ? <p role="alert">Antrean belum dapat dimuat. Pastikan sesi ADMIN aktif.</p> : <>
      {!data?.data?.length && <p className="text-sm">Tidak ada permohonan pada status ini.</p>}
      {data?.data?.map((row) => <article key={row.id} className="space-y-2 rounded-xl border border-[#E1E5E1] p-4 text-sm">
        <p className="break-words font-semibold">{row.user.name} · {row.user.email}</p>
        {row.user.phone && <p>WhatsApp: {row.user.phone}</p>}
        <p>Meminta kategori {categories[row.requestedCategory]} · Pengiriman ke-{row.version}</p>
        {row.reviewNote && <p className="whitespace-pre-line">Catatan: {row.reviewNote}</p>}
        <div className="flex flex-wrap gap-3">
          <a href={`/api/v1/identity-verifications/${row.id}/document`} className="inline-flex min-h-11 items-center underline">Unduh Identitas Privat</a>
          {row.status === 'PENDING' && ['APPROVED', 'REJECTED'].map((decision) => <button key={decision} type="button" onClick={() => { setSelected({ row, decision }); setNote(''); setActionError(''); }} className="min-h-11 rounded-full border px-4 font-semibold">{decision === 'APPROVED' ? 'Setujui Kategori' : 'Minta Perbaikan'}</button>)}
        </div>
      </article>)}
      <div className="flex items-center gap-3 text-sm"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="min-h-11 px-3 disabled:opacity-40">Sebelumnya</button><span>Halaman {page}</span><button type="button" disabled={page >= (data?.meta?.totalPages || 1)} onClick={() => setPage(page + 1)} className="min-h-11 px-3 disabled:opacity-40">Berikutnya</button></div>
    </>}
    {message && <p role="status" className="text-sm text-[#166534]">{message}</p>}
    <ConfirmDialog open={Boolean(selected)} title={selected?.decision === 'APPROVED' ? 'Setujui identitas pendaftar?' : 'Kirim permintaan perbaikan?'} description={selected ? `Pemohon: ${selected.row.user.name}. Periksa berkas dan catat dasar keputusan Anda.` : ''} confirmLabel="Simpan Keputusan" variant="info" busy={busy} confirmDisabled={note.trim().length < 6} onConfirm={review} onCancel={() => { if (!busy) setSelected(null); }}>
      <label htmlFor="identity-review-note" className="block text-sm font-semibold">Catatan pemeriksaan / alasan perbaikan</label>
      <textarea id="identity-review-note" value={note} onChange={(e) => setNote(e.target.value)} minLength={6} maxLength={1000} rows={3} disabled={busy} className="mt-2 w-full rounded-lg border p-3 text-sm" />
      <p className="mt-1 text-xs text-[#626A6C]">Jangan menyalin nomor identitas atau isi dokumen ke catatan.</p>
      {actionError && <p role="alert" className="mt-2 text-sm text-[#991B1B]">{actionError}</p>}
    </ConfirmDialog>
  </section>;
}

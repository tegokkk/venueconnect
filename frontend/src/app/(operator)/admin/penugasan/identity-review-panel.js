'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { CheckCircle2, FileDown, RotateCcw, XCircle } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import ConfirmDialog from '@/components/ui/confirm-dialog';

const categories = {
  MAHASISWA: 'Mahasiswa',
  DOSEN_PEGAWAI: 'Dosen / Pegawai',
  UMUM: 'Masyarakat Umum'
};

const statusBadges = {
  PENDING: 'border-[#E9D7A7] bg-[#FBF4E2] text-[#854D0E]',
  APPROVED: 'border-[#C8D9D3] bg-[#E8F2EE] text-[#173B32]',
  REJECTED: 'border-[#F2C9C4] bg-[#FDECEB] text-[#B42318]'
};

const statusLabels = {
  PENDING: 'Menunggu Persetujuan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak / Perlu Perbaikan'
};

export default function IdentityReviewPanel() {
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ['identity-queue', status, page],
    () => apiClient.get(`/admin/identity-verifications?status=${status}&page=${page}&pageSize=10`),
    { shouldRetryOnError: false }
  );

  async function review() {
    if (!selected || busy || note.trim().length < 6) return;
    setBusy(true);
    setActionError('');
    try {
      await apiClient.post(`/admin/identity-verifications/${selected.row.id}`, {
        decision: selected.decision,
        note: note.trim(),
        version: selected.row.version
      });
      setMessage(
        selected.decision === 'APPROVED'
          ? `Pendaftaran akun ${selected.row.user.name} disetujui dan sudah aktif untuk masuk.`
          : `Permintaan perbaikan untuk ${selected.row.user.name} telah dikirim.`
      );
      setSelected(null);
      await mutate();
    } catch (cause) {
      setActionError(cause.message || 'Keputusan gagal disimpan.');
    } finally {
      setBusy(false);
    }
  }

  const total = data?.meta?.total ?? 0;

  return (
    <section
      aria-labelledby="identity-queue-heading"
      className="space-y-4 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-col gap-3 border-b border-[#E1E5E1] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="identity-queue-heading" className="text-base font-bold text-[#17191B]">
              Verifikasi Pendaftaran Akun Baru
            </h2>
            <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
              {total} Pendaftar
            </span>
          </div>
          <p className="mt-1 text-xs text-[#626A6C]">
            Periksa berkas identitas pendaftar baru, lalu setujui untuk mengaktifkan akun sesuai kategorinya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="identity-status-filter" className="sr-only">
            Filter status verifikasi akun
          </label>
          <select
            id="identity-status-filter"
            name="status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none"
          >
            <option value="PENDING">Menunggu Persetujuan</option>
            <option value="APPROVED">Disetujui</option>
            <option value="REJECTED">Ditolak / Perlu Perbaikan</option>
          </select>
          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
          >
            <RotateCcw size={13} className={isValidating ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#C8D9D3] bg-[#E8F2EE] px-4 py-2.5 text-xs font-semibold text-[#173B32]"
        >
          <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}

      {isLoading ? (
        <p role="status" className="py-8 text-center text-xs text-[#626A6C]">
          Memuat antrean verifikasi akun…
        </p>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-[#F2C9C4] bg-[#FDECEB] p-4 text-xs font-semibold text-[#B42318]">
          Antrean belum dapat dimuat. Pastikan sesi ADMIN aktif.
        </p>
      ) : (
        <>
          {!data?.data?.length ? (
            <div className="rounded-xl border border-dashed border-[#D9DFD9] py-10 text-center text-xs text-[#626A6C]">
              Tidak ada pendaftaran akun pada status ini.
            </div>
          ) : (
            <div className="space-y-3">
              {data.data.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#E1E5E1] bg-[#FCFDFC] p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-bold text-[#17191B]">{row.user.name}</p>
                      <span className="inline-flex rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 py-0.5 text-[11px] font-bold text-[#173B32]">
                        {categories[row.requestedCategory] || row.requestedCategory}
                      </span>
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          statusBadges[row.status] || 'border-[#D9DFD9] bg-[#F4F5F2] text-[#17191B]'
                        }`}
                      >
                        {statusLabels[row.status] || row.status}
                      </span>
                    </div>
                    <p className="break-all text-xs text-[#505759]">
                      {row.user.email}
                      {row.user.phone ? ` · WhatsApp: ${row.user.phone}` : ''}
                    </p>
                    <p className="text-[11px] text-[#626A6C]">
                      Pengajuan ke-{row.version} · Status akun:{' '}
                      <strong>{row.user.emailVerified ? 'Aktif' : 'Belum Aktif (Menunggu Persetujuan)'}</strong>
                    </p>
                    {row.reviewNote && (
                      <p className="mt-1 whitespace-pre-line rounded-lg bg-[#F4F5F2] px-3 py-1.5 text-xs text-[#3B4042]">
                        Catatan: {row.reviewNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <a
                      href={`/api/v1/identity-verifications/${row.id}/document`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                    >
                      <FileDown size={13} aria-hidden="true" />
                      <span>Berkas Identitas</span>
                    </a>
                    {row.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected({ row, decision: 'APPROVED' });
                            setNote('Identitas pendaftar sesuai dan disetujui.');
                            setActionError('');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#245C4D] px-3.5 text-xs font-semibold text-white hover:bg-[#173B32]"
                        >
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Setujui Akun</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected({ row, decision: 'REJECTED' });
                            setNote('');
                            setActionError('');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#F2C9C4] bg-white px-3.5 text-xs font-semibold text-[#B42318] hover:bg-[#FDECEB]"
                        >
                          <XCircle size={13} aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {(data?.meta?.totalPages || 1) > 1 && (
            <div className="flex items-center justify-between border-t border-[#E1E5E1] pt-3 text-xs">
              <span className="text-[#626A6C]">
                Halaman {page} dari {data?.meta?.totalPages || 1}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="h-8 rounded-lg border border-[#D9DFD9] bg-white px-3 font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= (data?.meta?.totalPages || 1)}
                  onClick={() => setPage(page + 1)}
                  className="h-8 rounded-lg border border-[#D9DFD9] bg-white px-3 font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(selected)}
        title={selected?.decision === 'APPROVED' ? 'Setujui pendaftaran akun?' : 'Tolak pendaftaran akun?'}
        description={
          selected
            ? `${selected.row.user.name} (${selected.row.user.email}) — Kategori: ${
                categories[selected.row.requestedCategory] || selected.row.requestedCategory
              }`
            : ''
        }
        confirmLabel={selected?.decision === 'APPROVED' ? 'Ya, Setujui & Aktifkan' : 'Simpan Penolakan'}
        variant={selected?.decision === 'APPROVED' ? 'info' : 'danger'}
        busy={busy}
        confirmDisabled={note.trim().length < 6}
        onConfirm={review}
        onCancel={() => {
          if (!busy) setSelected(null);
        }}
      >
        <label htmlFor="identity-review-note" className="block text-sm font-semibold text-[#17191B]">
          Catatan verifikasi
        </label>
        <textarea
          id="identity-review-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          minLength={6}
          maxLength={1000}
          rows={3}
          disabled={busy}
          placeholder={
            selected?.decision === 'APPROVED'
              ? 'Contoh: Identitas pendaftar sesuai dan disetujui.'
              : 'Contoh: Foto KTM buram, silakan unggah ulang berkas yang jelas.'
          }
          className="mt-2 w-full rounded-lg border border-[#D9DFD9] p-3 text-sm text-[#17191B]"
        />
        {actionError && (
          <p role="alert" className="mt-2 text-sm text-[#991B1B]">
            {actionError}
          </p>
        )}
      </ConfirmDialog>
    </section>
  );
}

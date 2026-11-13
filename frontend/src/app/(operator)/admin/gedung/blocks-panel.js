'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ApiRequestError,
  createBuildingBlock,
  deleteBuildingBlock,
  getAdminBuildings,
  getBuildingBlocks,
  getCurrentUser
} from '@/lib/api-client';
import { formatDateTime, localDateTimeToIso } from '@/lib/formatters';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';

function errorText(error) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return 'Akses memerlukan akun ADMIN Subbagian Rumah Tangga.';
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
}

export default function BlocksPanel() {
  const [buildings, setBuildings] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [blocks, setBlocks] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState({ startsAt: '', endsAt: '', reason: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDeleteBlock, setPendingDeleteBlock] = useState(null);
  const [canManage, setCanManage] = useState(false);
  useEffect(() => {
    let active = true;
    getCurrentUser().then((result) => { if (active) setCanManage(Boolean(result.data?.roles?.includes('ADMIN'))); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const loadBlocks = useCallback(async (slug, nextPage = 1) => {
    if (!slug) return;
    try {
      const result = await getBuildingBlocks(slug, { page: nextPage });
      setBlocks(result.data ?? []);
      setPage(result.meta?.page ?? nextPage);
      setTotalPages(result.meta?.totalPages ?? 1);
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAdminBuildings()
      .then((result) => {
        if (cancelled) return;
        const next = result.data ?? [];
        setBuildings(next);
        const nextSlug = next[0]?.slug || '';
        setSelectedSlug(nextSlug);
        if (!nextSlug) setLoading(false);
      })
      .catch((loadError) => { if (!cancelled) setError(errorText(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedSlug) return undefined;
    let cancelled = false;
    getBuildingBlocks(selectedSlug, { page: 1 })
      .then((result) => {
        if (cancelled) return;
        setBlocks(result.data ?? []);
        setPage(result.meta?.page ?? 1);
        setTotalPages(result.meta?.totalPages ?? 1);
      })
      .catch((loadError) => { if (!cancelled) setError(errorText(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedSlug]);

  const changeBuilding = (slug) => {
    setSelectedSlug(slug);
    setLoading(true);
    setError('');
  };

  const changePage = (nextPage) => {
    setLoading(true);
    setError('');
    loadBlocks(selectedSlug, nextPage);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const startsAt = localDateTimeToIso(form.startsAt);
      const endsAt = localDateTimeToIso(form.endsAt);
      if (!startsAt || !endsAt) throw new Error('Waktu tidak valid pada zona produk. Periksa tanggal atau perubahan waktu zona.');
      await createBuildingBlock(selectedSlug, {
        startsAt,
        endsAt,
        reason: form.reason.trim()
      });
      setNotice('Jadwal gedung berhasil diblokir.');
      setForm({ startsAt: '', endsAt: '', reason: '' });
      await loadBlocks(selectedSlug, 1);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  };

  const confirmRemoveBlock = () => {
    if (!pendingDeleteBlock) return;
    const block = pendingDeleteBlock;
    setPendingDeleteBlock(null);
    setSaving(true);
    setError('');
    setNotice('');
    deleteBuildingBlock(selectedSlug, block.id)
      .then(async () => { setNotice('Blokir jadwal berhasil dihapus.'); await loadBlocks(selectedSlug, page); })
      .catch((actionError) => setError(errorText(actionError)))
      .finally(() => setSaving(false));
  };

  return (
    <section aria-labelledby="schedule-block-title" className="space-y-6 rounded-[24px] border border-[#E1E5E1] bg-[#F4F5F2]/50 p-5 sm:p-7">
      <header>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#245C4D]">Administrasi</p>
        <h2 id="schedule-block-title" className="font-serif text-xl font-bold text-[#17191B]">Blokir Jadwal Gedung</h2>
        <p className="mt-1 text-sm text-[#626A6C]">Gunakan untuk pemeliharaan atau kegiatan yang tidak menerima booking. Backend menolak blokir yang bertabrakan dengan booking aktif.</p>
      </header>

      {error && <div role="alert" className="rounded-[18px] border border-[#FECACA] bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">{error}</div>}
      {notice && <div role="status" className="rounded-[18px] border border-[#A7F3D0] bg-[#DCFCE7] p-4 text-sm text-[#166534]">{notice}</div>}
      
      <label className="block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Pilih gedung
        <select value={selectedSlug} onChange={(event) => changeBuilding(event.target.value)} disabled={buildings.length === 0} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden">
          {buildings.length === 0 ? <option value="">Belum ada gedung</option> : buildings.map((building) => <option key={building.id} value={building.slug}>{building.name}</option>)}
        </select>
      </label>

      {canManage && <form onSubmit={submit} className="grid gap-4 rounded-[20px] border border-[#E1E5E1] bg-white p-5 sm:grid-cols-2">
        <h3 className="font-serif font-bold text-[#17191B] sm:col-span-2">Tambah Blokir Jadwal</h3>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Mulai (zona waktu WIB)
          <input type="datetime-local" value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} required className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
        </label>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Selesai (zona waktu WIB)
          <input type="datetime-local" value={form.endsAt} onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))} required className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
        </label>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C] sm:col-span-2">Alasan
          <input value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} required minLength={3} maxLength={500} placeholder="Contoh: Pemeliharaan instalasi pendingin ruangan & pembersihan karpet" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
        </label>
        <p className="text-xs text-[#626A6C] sm:col-span-2">Waktu input dan daftar blokir mengikuti zona operasional kampus (WIB).</p>
        <div className="pt-2 sm:col-span-2">
          <Button disabled={saving || !selectedSlug} className="rounded-full">{saving ? 'Menyimpan…' : 'Blokir Jadwal'}</Button>
        </div>
      </form>}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif font-bold text-[#17191B]">Daftar Blokir</h3>
          <Button type="button" size="sm" variant="outline" onClick={() => changePage(page)} disabled={loading || !selectedSlug} className="rounded-full text-xs">Muat ulang</Button>
        </div>
        {loading ? <p role="status" className="rounded-[18px] border border-[#E1E5E1] bg-white p-5 text-sm text-[#626A6C]">Memuat blokir jadwal…</p> : blocks.length === 0 ? <p className="rounded-[18px] border border-[#E1E5E1] bg-white p-5 text-sm text-[#626A6C]">Belum ada blokir untuk gedung ini.</p> : (
          <ul className="divide-y divide-[#E1E5E1] rounded-[20px] border border-[#E1E5E1] bg-white">
            {blocks.map((block) => <li key={block.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div><p className="font-semibold text-sm text-[#17191B]">{block.reason}</p><p className="mt-0.5 text-xs text-[#626A6C]">{formatDateTime(block.startsAt)} – {formatDateTime(block.endsAt)} (WIB)</p></div>
              {canManage && <Button type="button" size="sm" variant="ghost" onClick={() => setPendingDeleteBlock(block)} disabled={saving} className="rounded-full text-xs text-rose-700 hover:bg-rose-50">Hapus blokir</Button>}
            </li>)}
          </ul>
        )}
        {totalPages > 1 && <div className="flex items-center justify-end gap-3 text-sm">
          <Button type="button" size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => changePage(page - 1)} className="rounded-full text-xs">Sebelumnya</Button>
          <span className="text-xs text-[#626A6C]">Halaman {page} dari {totalPages}</span>
          <Button type="button" size="sm" variant="outline" disabled={page >= totalPages || loading} onClick={() => changePage(page + 1)} className="rounded-full text-xs">Berikutnya</Button>
        </div>}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteBlock)}
        title="Hapus Blokir Jadwal?"
        description={
          pendingDeleteBlock
            ? `Hapus blokir jadwal mulai ${formatDateTime(pendingDeleteBlock.startsAt)} (${pendingDeleteBlock.reason})? Slot waktu akan kembali tersedia untuk pengajuan.`
            : ''
        }
        confirmLabel="Ya, Hapus Blokir"
        cancelLabel="Batal"
        variant="destructive"
        busy={saving}
        onConfirm={confirmRemoveBlock}
        onCancel={() => setPendingDeleteBlock(null)}
      />
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { ApiRequestError, createAdminBuildingRate, getAdminBuildingRates, getAdminBuildings, updateAdminBuildingRate } from '@/lib/api-client';
import { formatCurrencyAmount } from '@/lib/currency-format';
import { formatDate, instantToLocalDateTime, localDateTimeToIso } from '@/lib/formatters';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';

const emptyForm = { name: '', audienceType: '', amount: '', unit: '', validFrom: '', validUntil: '', isBookable: false, maxDurationMinutes: '' };

function errorText(error) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return 'Akses memerlukan akun ADMIN Subbagian Rumah Tangga.';
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
}

function dateLabel(value) {
  return value ? formatDate(value) : 'Tanpa tanggal akhir';
}

export default function RatesPanel() {
  const [buildings, setBuildings] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [rates, setRates] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDeactivateRate, setPendingDeactivateRate] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getAdminBuildings()
      .then((result) => {
        if (cancelled) return;
        const nextBuildings = result.data ?? [];
        setBuildings(nextBuildings);
        setSelectedSlug(nextBuildings[0]?.slug ?? '');
        if (!nextBuildings.length) setLoading(false);
      })
      .catch((loadError) => { if (!cancelled) { setError(errorText(loadError)); setLoading(false); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedSlug) return undefined;
    let cancelled = false;
    getAdminBuildingRates(selectedSlug, { page })
      .then((result) => {
        if (cancelled) return;
        setRates(result.data ?? []);
        setPage(result.meta?.page ?? page);
        setTotalPages(result.meta?.totalPages ?? 1);
      })
      .catch((loadError) => { if (!cancelled) setError(errorText(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedSlug, page]);

  const refreshRates = async () => {
    if (!selectedSlug) return;
    try {
      const result = await getAdminBuildingRates(selectedSlug, { page });
      setRates(result.data ?? []);
      setTotalPages(result.meta?.totalPages ?? 1);
    } catch (loadError) {
      setError(errorText(loadError));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const validFrom = localDateTimeToIso(form.validFrom);
    const validUntil = form.validUntil ? localDateTimeToIso(form.validUntil) : null;
    if (!validFrom || (form.validUntil && !validUntil)) {
      setError('Waktu tarif tidak valid pada zona produk. Periksa tanggal atau perubahan waktu zona.');
      setSaving(false);
      return;
    }
    const data = {
      name: form.name.trim(),
      audienceType: form.audienceType,
      amount: form.amount,
      currency: 'IDR',
      unit: form.unit.trim(),
      validFrom,
      validUntil,
      isBookable: form.isBookable,
      maxDurationMinutes: form.maxDurationMinutes === '' ? null : Number(form.maxDurationMinutes)
    };
    try {
      if (editingId) await updateAdminBuildingRate(selectedSlug, editingId, data);
      else await createAdminBuildingRate(selectedSlug, data);
      setNotice(editingId ? 'Tarif berhasil diperbarui.' : 'Tarif berhasil ditambahkan. Pastikan nilainya telah disahkan sebelum dipublikasikan.');
      setForm(emptyForm);
      setEditingId(null);
      setPage(1);
      const result = await getAdminBuildingRates(selectedSlug, { page: 1 });
      setRates(result.data ?? []);
      setTotalPages(result.meta?.totalPages ?? 1);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  };

  const edit = (rate) => {
    setEditingId(rate.id);
    setForm({
      name: rate.name ?? 'Tarif gedung',
      audienceType: rate.audienceType,
      amount: rate.amount,
      unit: rate.unit,
      validFrom: instantToLocalDateTime(rate.validFrom),
      validUntil: rate.validUntil ? instantToLocalDateTime(rate.validUntil) : '',
      isBookable: rate.isBookable,
      maxDurationMinutes: rate.maxDurationMinutes == null ? '' : String(rate.maxDurationMinutes)
    });
    setError('');
    setNotice('');
  };

  const confirmDeactivate = async () => {
    if (!pendingDeactivateRate) return;
    const rate = pendingDeactivateRate;
    setPendingDeactivateRate(null);
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await updateAdminBuildingRate(selectedSlug, rate.id, { isActive: false });
      setNotice('Tarif berhasil dinonaktifkan.');
      await refreshRates();
    } catch (actionError) {
      setError(errorText(actionError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="rate-admin-title" className="space-y-6 rounded-[24px] border border-[#E1E5E1] bg-[#F4F5F2]/50 p-5 sm:p-7">
      <header>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#245C4D]">Administrasi</p>
        <h2 id="rate-admin-title" className="font-serif text-xl font-bold text-[#17191B]">Kelola Tarif Gedung</h2>
        <p className="mt-1 text-sm text-[#626A6C]">Masukkan hanya tarif dan periode berlaku yang sudah disahkan. Hanya tarif kategori Eksternal yang tampil di katalog publik dan dipakai untuk pengajuan sewa luar kampus. Kategori Internal/Semua tetap tercatat untuk administrasi lama, tetapi tidak dipakai pada peminjaman.</p>
      </header>

      {error && <div role="alert" className="rounded-[18px] border border-[#FECACA] bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">{error}</div>}
      {notice && <div role="status" className="rounded-[18px] border border-[#A7F3D0] bg-[#DCFCE7] p-4 text-sm text-[#166534]">{notice}</div>}

      {buildings.length === 0 && !loading ? <p className="rounded-[18px] border border-[#E1E5E1] bg-white p-5 text-sm text-[#17191B]">Tambahkan gedung sebelum mengelola tarif.</p> : <>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Pilih gedung
          <select value={selectedSlug} onChange={(event) => { setLoading(true); setError(''); setPage(1); setSelectedSlug(event.target.value); }} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden">
            {buildings.map((building) => <option key={building.id} value={building.slug}>{building.name}</option>)}
          </select>
        </label>

        <form onSubmit={submit} className="grid gap-4 rounded-[20px] border border-[#E1E5E1] bg-white p-5 sm:grid-cols-2">
          <h3 className="font-serif font-bold text-[#17191B] sm:col-span-2">{editingId ? 'Ubah Tarif' : 'Tambah Tarif yang Disahkan'}</h3>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Nama tarif
            <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required maxLength={100} placeholder="Contoh: Tarif penggunaan aula" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Kategori pemohon
            <select value={form.audienceType} onChange={(event) => setForm((current) => ({ ...current, audienceType: event.target.value }))} required className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden">
              <option value="">Pilih kategori</option><option value="EXTERNAL">Eksternal · sewa luar kampus</option><option value="INTERNAL">Internal · administrasi saja</option><option value="ALL">Semua · administrasi lama saja</option>
            </select>
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Nominal (IDR)
            <input type="number" min="0" max="9999999999.99" step="0.01" value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} required className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Satuan tarif
            <input value={form.unit} onChange={(event) => setForm((current) => ({ ...current, unit: event.target.value }))} required maxLength={50} placeholder="Satuan dari keputusan resmi" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Berlaku mulai
            <input type="datetime-local" value={form.validFrom} onChange={(event) => setForm((current) => ({ ...current, validFrom: event.target.value }))} required className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Berlaku sampai (opsional)
            <input type="datetime-local" value={form.validUntil} onChange={(event) => setForm((current) => ({ ...current, validUntil: event.target.value }))} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-[#17191B]"><input type="checkbox" checked={form.isBookable} onChange={(event) => setForm((current) => ({ ...current, isBookable: event.target.checked }))} className="h-4 w-4 accent-[#245C4D]" />Dapat dipakai untuk tagihan sewa otomatis</label>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Durasi maksimum (menit, opsional)
            <input type="number" min="1" step="1" value={form.maxDurationMinutes} onChange={(event) => setForm((current) => ({ ...current, maxDurationMinutes: event.target.value }))} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
          </label>
          <p className="text-xs leading-5 text-[#626A6C] sm:col-span-2">Centang tagihan otomatis hanya untuk tarif tetap dengan ruang fisik dan batas durasi yang jelas; tarif per orang/jam/minggu/bulan atau komponen tambahan tetap informasi sampai rumusnya disahkan. Tanggal memakai WIB. Sistem menolak tarif bernama sama atau dua tarif yang dapat dipesan dan tumpang tindih.</p>
          <div className="flex flex-wrap gap-2 pt-2 sm:col-span-2">
            <Button type="submit" disabled={saving || !selectedSlug} className="rounded-full">{saving ? 'Menyimpan…' : editingId ? 'Simpan Perubahan' : 'Tambah Tarif'}</Button>
            {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-full">Batal</Button>}
          </div>
        </form>

        {loading ? <p role="status" className="rounded-[18px] border border-[#E1E5E1] bg-white p-5 text-sm text-[#626A6C]">Memuat tarif…</p> : rates.length === 0 ? <p role="status" className="rounded-[18px] border border-[#E1E5E1] bg-white p-5 text-sm text-[#626A6C]">Belum ada tarif tersimpan untuk gedung ini.</p> : (
          <ul className="divide-y divide-[#E1E5E1] rounded-[20px] border border-[#E1E5E1] bg-white">
            {rates.map((rate) => <li key={rate.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold text-[#17191B]">{rate.name} · {formatCurrencyAmount(rate.amount, rate.currency) ?? 'Nominal tidak valid'} · {rate.unit}</p>
                <p className="mt-0.5 text-xs text-[#626A6C]">{rate.audienceType} · {dateLabel(rate.validFrom)} – {dateLabel(rate.validUntil)} · {rate.isBookable ? 'Tagihan otomatis' : 'Informasi harga saja'}</p>
                <span className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${rate.isActive ? 'bg-[#E8F2EE] text-[#173B32]' : 'bg-[#F4F5F2] text-[#626A6C]'}`}>{rate.isActive ? 'Aktif' : 'Nonaktif'}</span>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => edit(rate)} disabled={saving} className="rounded-full text-xs">Ubah</Button>
                {rate.isActive && <Button type="button" size="sm" variant="ghost" onClick={() => setPendingDeactivateRate(rate)} disabled={saving} className="rounded-full text-xs text-rose-700 hover:bg-rose-50">Nonaktifkan</Button>}
              </div>
            </li>)}
          </ul>
        )}
        {totalPages > 1 && <div className="flex items-center justify-end gap-3 text-sm">
          <Button type="button" size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="rounded-full text-xs">Sebelumnya</Button>
          <span className="text-xs text-[#626A6C]">Halaman {page} dari {totalPages}</span>
          <Button type="button" size="sm" variant="outline" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="rounded-full text-xs">Berikutnya</Button>
        </div>}
      </>}

      <ConfirmDialog
        open={Boolean(pendingDeactivateRate)}
        title="Nonaktifkan Tarif Gedung?"
        description={
          pendingDeactivateRate
            ? `Nonaktifkan tarif "${pendingDeactivateRate.name}"? Snapshot booking yang sudah tercatat tetap dipertahankan.`
            : ''
        }
        confirmLabel="Ya, Nonaktifkan"
        cancelLabel="Batal"
        variant="destructive"
        busy={saving}
        onConfirm={confirmDeactivate}
        onCancel={() => setPendingDeactivateRate(null)}
      />
    </section>
  );
}

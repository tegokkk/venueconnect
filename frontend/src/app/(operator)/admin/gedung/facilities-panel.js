'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ApiRequestError,
  attachFacilityToBuilding,
  deleteFacility,
  detachFacilityFromBuilding,
  getAdminBuildings,
  getFacilities,
  saveFacility,
  updateBuildingFacility
} from '@/lib/api-client';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';

const emptyFacility = { name: '', description: '' };

function errorText(error) {
  if (error instanceof ApiRequestError && [401, 403].includes(error.status)) {
    return 'Akses memerlukan akun ADMIN Subbagian Rumah Tangga.';
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.';
}

export default function FacilitiesPanel() {
  const [facilities, setFacilities] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [facilityForm, setFacilityForm] = useState(emptyFacility);
  const [editingId, setEditingId] = useState(null);
  const [attachId, setAttachId] = useState('');
  const [attachDetail, setAttachDetail] = useState('');
  const [details, setDetails] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDeleteFacility, setPendingDeleteFacility] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [facilityResult, buildingResult] = await Promise.all([getFacilities(), getAdminBuildings()]);
      const nextBuildings = buildingResult.data ?? [];
      setFacilities(facilityResult.data ?? []);
      setBuildings(nextBuildings);
      setSelectedSlug((current) => nextBuildings.some((building) => building.slug === current)
        ? current
        : nextBuildings[0]?.slug || '');
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getFacilities(), getAdminBuildings()])
      .then(([facilityResult, buildingResult]) => {
        if (cancelled) return;
        const nextBuildings = buildingResult.data ?? [];
        setFacilities(facilityResult.data ?? []);
        setBuildings(nextBuildings);
        setSelectedSlug((current) => nextBuildings.some((building) => building.slug === current)
          ? current
          : nextBuildings[0]?.slug || '');
      })
      .catch((loadError) => { if (!cancelled) setError(errorText(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const selectedBuilding = buildings.find((building) => building.slug === selectedSlug);
  const attachedIds = new Set((selectedBuilding?.facilities ?? []).map(({ facility }) => facility.id));
  const availableFacilities = facilities.filter(({ id }) => !attachedIds.has(id));

  const saveMaster = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await saveFacility({ name: facilityForm.name.trim(), description: facilityForm.description.trim() || null }, editingId);
      setNotice(editingId ? 'Fasilitas berhasil diperbarui.' : 'Fasilitas berhasil ditambahkan.');
      setFacilityForm(emptyFacility);
      setEditingId(null);
      await refresh();
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (action, successMessage) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
      await refresh();
    } catch (actionError) {
      setError(errorText(actionError));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteFacility = async () => {
    if (!pendingDeleteFacility) return;
    const target = pendingDeleteFacility;
    setPendingDeleteFacility(null);
    await runAction(() => deleteFacility(target.id), 'Fasilitas berhasil dihapus.');
  };

  return (
    <section aria-labelledby="facility-admin-title" className="space-y-6 rounded-[24px] border border-[#E1E5E1] bg-[#F4F5F2]/50 p-5 sm:p-7">
      <header>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#245C4D]">Administrasi</p>
        <h2 id="facility-admin-title" className="font-serif text-xl font-bold text-[#17191B]">Kelola Fasilitas</h2>
        <p className="mt-1 text-sm text-[#626A6C]">Atur master fasilitas dan fasilitas yang tersedia di setiap gedung.</p>
      </header>

      {error && <div role="alert" className="rounded-[18px] border border-[#FECACA] bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">{error}</div>}
      {notice && <div role="status" className="rounded-[18px] border border-[#A7F3D0] bg-[#DCFCE7] p-4 text-sm text-[#166534]">{notice}</div>}

      <form onSubmit={saveMaster} className="grid gap-4 rounded-[20px] border border-[#E1E5E1] bg-white p-5 sm:grid-cols-2">
        <h3 className="font-serif font-bold text-[#17191B] sm:col-span-2">{editingId ? 'Ubah Fasilitas' : 'Tambah Master Fasilitas'}</h3>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Nama fasilitas
          <input value={facilityForm.name} onChange={(event) => setFacilityForm((current) => ({ ...current, name: event.target.value }))} required maxLength={100} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
        </label>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Deskripsi
          <input value={facilityForm.description} onChange={(event) => setFacilityForm((current) => ({ ...current, description: event.target.value }))} maxLength={1000} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden" />
        </label>
        <div className="flex flex-wrap gap-2 pt-2 sm:col-span-2">
          <Button disabled={saving} className="rounded-full">{saving ? 'Menyimpan…' : editingId ? 'Simpan Fasilitas' : 'Tambah Fasilitas'}</Button>
          {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setFacilityForm(emptyFacility); }} className="rounded-full">Batal</Button>}
        </div>
      </form>

      {loading ? <p role="status" className="rounded-[18px] border border-[#E1E5E1] bg-white p-5 text-sm text-[#626A6C]">Memuat data fasilitas…</p> : (
        <>
          <div className="overflow-x-auto rounded-[20px] border border-[#E1E5E1] bg-white">
            {facilities.length === 0 ? <p className="p-5 text-sm text-[#626A6C]">Belum ada master fasilitas.</p> : (
              <ul className="divide-y divide-[#E1E5E1]">
                {facilities.map((facility) => (
                  <li key={facility.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div><p className="font-semibold text-[#17191B]">{facility.name}</p><p className="mt-0.5 text-xs text-[#626A6C]">{facility.description || 'Tanpa deskripsi'}</p></div>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => { setEditingId(facility.id); setFacilityForm({ name: facility.name, description: facility.description ?? '' }); }} className="rounded-full text-xs">Ubah</Button>
                      <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setPendingDeleteFacility(facility)} className="rounded-full text-xs text-rose-700 hover:bg-rose-50">Hapus</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-4 rounded-[20px] border border-[#E1E5E1] bg-white p-5">
            <h3 className="font-serif font-bold text-[#17191B]">Fasilitas per Gedung</h3>
            {buildings.length === 0 ? <p className="text-sm text-[#626A6C]">Tambahkan gedung terlebih dahulu.</p> : <>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Pilih gedung
                <select value={selectedSlug} onChange={(event) => setSelectedSlug(event.target.value)} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden">
                  {buildings.map((building) => <option key={building.id} value={building.slug}>{building.name}</option>)}
                </select>
              </label>
              <form onSubmit={(event) => { event.preventDefault(); if (!attachId) return; runAction(() => attachFacilityToBuilding(selectedSlug, { facilityId: attachId, detail: attachDetail.trim() || null }), 'Fasilitas berhasil dipasang ke gedung.'); setAttachId(''); setAttachDetail(''); }} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Master fasilitas
                  <select value={attachId} onChange={(event) => setAttachId(event.target.value)} required disabled={availableFacilities.length === 0} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden">
                    <option value="">{availableFacilities.length ? 'Pilih fasilitas' : 'Semua fasilitas sudah terpasang'}</option>
                    {availableFacilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Detail untuk gedung (opsional)
                  <input value={attachDetail} onChange={(event) => setAttachDetail(event.target.value)} maxLength={500} className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden" />
                </label>
                <Button disabled={saving || !attachId} className="rounded-full self-end">Pasang</Button>
              </form>
              {(selectedBuilding?.facilities ?? []).length === 0 ? <p className="text-sm text-[#626A6C]">Belum ada fasilitas terpasang.</p> : <ul className="divide-y divide-[#E1E5E1] rounded-[16px] border border-[#E1E5E1]">
                {selectedBuilding.facilities.map(({ facility, detail }) => <li key={facility.id} className="flex flex-wrap items-center gap-3 p-3.5">
                  <div className="min-w-40 flex-1"><p className="font-semibold text-sm text-[#17191B]">{facility.name}</p><p className="text-xs text-[#626A6C]">{detail || 'Tanpa detail khusus'}</p></div>
                  <input aria-label={`Detail ${facility.name}`} value={details[facility.id] ?? detail ?? ''} onChange={(event) => setDetails((current) => ({ ...current, [facility.id]: event.target.value }))} maxLength={500} placeholder="Detail gedung" className="min-h-11 flex-1 rounded-[14px] border border-[#E1E5E1] px-3.5 text-sm" />
                  <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => runAction(() => updateBuildingFacility(selectedSlug, facility.id, details[facility.id] ?? detail ?? ''), 'Detail fasilitas diperbarui.')} className="rounded-full text-xs">Simpan detail</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => runAction(() => detachFacilityFromBuilding(selectedSlug, facility.id), 'Fasilitas dilepas dari gedung.')} className="rounded-full text-xs text-rose-700 hover:bg-rose-50">Lepas</Button>
                </li>)}
              </ul>}
            </>}
          </div>
        </>
      )}
      <Button type="button" variant="outline" onClick={refresh} disabled={loading} className="rounded-full">Muat ulang fasilitas</Button>

      <ConfirmDialog
        open={Boolean(pendingDeleteFacility)}
        title="Hapus Master Fasilitas?"
        description={
          pendingDeleteFacility
            ? `Hapus fasilitas "${pendingDeleteFacility.name}"? Fasilitas yang masih terpasang pada gedung harus dilepas terlebih dahulu.`
            : ''
        }
        confirmLabel="Ya, Hapus Fasilitas"
        cancelLabel="Batal"
        variant="destructive"
        busy={saving}
        onConfirm={confirmDeleteFacility}
        onCancel={() => setPendingDeleteFacility(null)}
      />
    </section>
  );
}

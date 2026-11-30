'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Layers,
  CircleDollarSign,
  CalendarX2,
  CheckCircle2,
  History,
  Lock,
  AlertTriangle,
  Plus,
  RefreshCw,
  ArrowLeft,
  LogIn
} from 'lucide-react';

import { ApiRequestError, createBuilding, getAdminBuildings, updateBuilding } from '@/lib/api-client';
import FacilitiesPanel from './facilities-panel';
import BlocksPanel from './blocks-panel';
import RatesPanel from './rates-panel';
import UsagePanel from './usage-panel';
import UsageHistoryPanel from './usage-history-panel';
import { Button } from '@/components/ui/button';

const emptyForm = {
  slug: '',
  name: '',
  description: '',
  location: '',
  capacity: '',
  termsAndConditions: '',
  termsApprovalReference: '',
  publishTerms: false,
  isActive: false,
  internalLoanEnabled: false,
  publicRentalEnabled: false
};

const OPERATOR_TABS = [
  { id: 'gedung', label: 'Data Gedung', icon: Building2, desc: 'Kelola identitas, kapasitas, dan status aktif gedung' },
  { id: 'fasilitas', label: 'Fasilitas', icon: Layers, desc: 'Kelola inventaris fasilitas penunjang per gedung' },
  { id: 'tarif', label: 'Tarif Sewa', icon: CircleDollarSign, desc: 'Atur ketentuan tarif penyewaan luar kampus' },
  { id: 'blokir', label: 'Blokir Jadwal', icon: CalendarX2, desc: 'Tutup jadwal gedung untuk pemeliharaan/agenda resmi' }
];

export default function ManageBuildingsPage() {
  const [activeTab, setActiveTab] = useState('gedung');
  const [buildings, setBuildings] = useState([]);
  const [page, setPage] = useState(1);
  const [pageMeta, setPageMeta] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingSlug, setEditingSlug] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  // Status akses: 'checking' | 'authorized' | 'forbidden' | 'error'
  const [authStatus, setAuthStatus] = useState('checking');
  const [errorMessage, setErrorMessage] = useState('');

  const loadBuildings = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const result = await getAdminBuildings({ page, pageSize: 12 });
      setBuildings(result.data ?? []);
      setPageMeta(result.meta ?? null);
      setAuthStatus('authorized');
    } catch (loadError) {
      if (loadError instanceof ApiRequestError && [401, 403].includes(loadError.status)) {
        setAuthStatus('forbidden');
        setErrorMessage('Sesi atau akun Anda tidak memiliki hak akses administrator pengelola gedung.');
      } else {
        setAuthStatus('error');
        setErrorMessage(loadError instanceof Error ? loadError.message : 'Terjadi gangguan koneksi ke layanan admin.');
      }
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    let cancelled = false;
    getAdminBuildings({ page, pageSize: 12 })
      .then((result) => {
        if (!cancelled) {
          setBuildings(result.data ?? []);
          setPageMeta(result.meta ?? null);
          setAuthStatus('authorized');
          setLoading(false);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          if (loadError instanceof ApiRequestError && [401, 403].includes(loadError.status)) {
            setAuthStatus('forbidden');
            setErrorMessage('Sesi atau akun Anda tidak memiliki hak akses administrator pengelola gedung.');
          } else {
            setAuthStatus('error');
            setErrorMessage(loadError instanceof Error ? loadError.message : 'Terjadi gangguan koneksi ke layanan admin.');
          }
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [page]);

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'termsAndConditions' || name === 'termsApprovalReference' ? { publishTerms: false } : {})
    }));
  };

  const editBuilding = (building) => {
    setEditingSlug(building.slug);
    setForm({
      slug: building.slug,
      name: building.name,
      description: building.description ?? '',
      location: building.location ?? '',
      capacity: building.capacity == null ? '' : String(building.capacity),
      termsAndConditions: building.termsAndConditions ?? '',
      termsApprovalReference: building.termsApprovalReference ?? '',
      publishTerms: Boolean(building.termsPublishedAt),
      isActive: building.isActive,
      internalLoanEnabled: building.internalLoanEnabled,
      publicRentalEnabled: building.publicRentalEnabled
    });
    setNotice('');
    setErrorMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setEditingSlug(null);
    setForm(emptyForm);
    setErrorMessage('');
    setNotice('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrorMessage('');
    setNotice('');
    const data = {
      slug: form.slug.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      location: form.location.trim() || null,
      capacity: form.capacity === '' ? null : Number(form.capacity),
      isActive: form.isActive,
      internalLoanEnabled: form.internalLoanEnabled,
      publicRentalEnabled: form.publicRentalEnabled
    };
    if (editingSlug) {
      data.termsAndConditions = form.termsAndConditions.trim() || null;
      data.termsApprovalReference = form.termsApprovalReference.trim() || null;
      data.publishTerms = form.publishTerms;
    }

    try {
      if (editingSlug) {
        await updateBuilding(editingSlug, data);
        setNotice('Data gedung berhasil diperbarui.');
      } else {
        await createBuilding(data);
        setNotice('Gedung baru berhasil ditambahkan.');
      }
      setEditingSlug(null);
      setForm(emptyForm);
      await loadBuildings();
    } catch (saveError) {
      setErrorMessage(saveError instanceof Error ? saveError.message : 'Gagal menyimpan data gedung.');
    } finally {
      setSaving(false);
    }
  };

  // UI-03: KONDISI 1 - AKSES DITOLAK (401/403)
  if (authStatus === 'forbidden') {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-50 text-rose-700">
            <Lock size={28} aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-bold tracking-tight text-[#17191B]">Akses Pengelola Diperlukan</h1>
          <p className="mt-2 text-sm leading-6 text-[#626A6C]">
            Halaman ini khusus untuk operator dan administrator fasilitas Polinela. Sesi Anda belum terautentikasi dengan hak akses yang memadai.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/masuk?redirect=/admin/gedung">
              <Button className="rounded-full gap-2">
                <LogIn size={16} />
                <span>Masuk dengan Akun Admin</span>
              </Button>
            </Link>
            <Link href="/">
              <Button variant="outline" className="rounded-full gap-2">
                <ArrowLeft size={16} />
                <span>Kembali ke Beranda</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // UI-03: KONDISI 2 - GAGAL MEMUAT DATA SERVER / KONEKSI
  if (authStatus === 'error') {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-700">
            <AlertTriangle size={28} aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-bold tracking-tight text-[#17191B]">Gagal Memuat Data Pengelola</h1>
          <p className="mt-2 text-sm leading-6 text-[#626A6C]">
            {errorMessage || 'Layanan administrasi sedang tidak dapat dihubungi. Periksa sambungan server backend Anda.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={loadBuildings} className="rounded-full gap-2">
              <RefreshCw size={16} />
              <span>Coba Muat Ulang</span>
            </Button>
            <Link href="/">
              <Button variant="outline" className="rounded-full">Kembali ke Beranda</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // UI-03 & UI-07: KONDISI 3 - TERAUTORISASI (TAMPILAN LENGKAP DENGAN TAB KERJA OPERATOR)
  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <header className="flex flex-col gap-3 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h1 className="text-base font-bold text-[#17191B] sm:text-lg">Data Gedung, Fasilitas, &amp; Tarif</h1>
          <p className="mt-0.5 text-xs text-[#626A6C]">
            Kelola master gedung, inventaris fasilitas, tarif sewa BLU, dan pemblokiran jadwal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadBuildings}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
            aria-label="Segarkan seluruh data"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>
        </div>
      </header>

      {/* Pesan status */}
      {errorMessage && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#991B1B]">
          {errorMessage}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-[#A7F3D0] bg-[#DCFCE7] p-3.5 text-xs font-semibold text-[#166534]">
          {notice}
        </div>
      )}

      {/* UI-07: Tab Navigasi Pekerjaan Operator */}
      <nav aria-label="Menu Pekerjaan Operator" className="overflow-x-auto">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#D9DFD9] bg-white p-1">
          {OPERATOR_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#17191B] text-white'
                    : 'text-[#505759] hover:bg-[#F4F5F2] hover:text-[#17191B]'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ISI TAB SESUAI PILIHAN OPERATOR */}
      {activeTab === 'gedung' && (
        <div className="space-y-6">
          {/* Form Tambah/Ubah Gedung */}
          <section aria-labelledby="building-form-title" className="rounded-[24px] border border-[#E1E5E1] bg-white p-5 shadow-xs sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="building-form-title" className="font-serif text-lg font-bold text-[#17191B]">
                  {editingSlug ? 'Perbarui Data Gedung' : 'Tambah Gedung Baru'}
                </h2>
                <p className="text-xs text-[#626A6C]">
                  {editingSlug ? `Mengedit data untuk gedung slug: ${editingSlug}` : 'Lengkapi data identitas dan ketersediaan gedung baru.'}
                </p>
              </div>
              {editingSlug && (
                <Button size="sm" variant="ghost" className="rounded-full text-xs text-[#626A6C]" onClick={resetForm}>
                  Batal Mengubah
                </Button>
              )}
            </div>

            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="building-slug" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                  Slug URL unik
                </label>
                <input
                  id="building-slug"
                  name="slug"
                  value={form.slug}
                  onChange={updateField}
                  required
                  maxLength={100}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  placeholder="gedung-serbaguna"
                  title="Gunakan huruf kecil, angka, dan tanda hubung."
                  className="w-full min-h-11 rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden"
                />
              </div>
              <div>
                <label htmlFor="building-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                  Nama gedung resmi
                </label>
                <input
                  id="building-name"
                  name="name"
                  value={form.name}
                  onChange={updateField}
                  required
                  maxLength={120}
                  placeholder="Gedung Serba Guna (GSG)"
                  className="w-full min-h-11 rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden"
                />
              </div>
              <div>
                <label htmlFor="building-location" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                  Lokasi / Alamat di kampus
                </label>
                <input
                  id="building-location"
                  name="location"
                  value={form.location}
                  onChange={updateField}
                  maxLength={200}
                  placeholder="Kawasan Kampus Polinela, Jl. Soekarno-Hatta"
                  className="w-full min-h-11 rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden"
                />
              </div>
              <div>
                <label htmlFor="building-capacity" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                  Kapasitas maksimum (orang)
                </label>
                <input
                  id="building-capacity"
                  name="capacity"
                  type="number"
                  min="1"
                  step="1"
                  value={form.capacity}
                  onChange={updateField}
                  placeholder="1000"
                  className="w-full min-h-11 rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="building-description" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                  Deskripsi fasilitas dan fungsi
                </label>
                <textarea
                  id="building-description"
                  name="description"
                  value={form.description}
                  onChange={updateField}
                  rows={3}
                  maxLength={2000}
                  placeholder="Jelaskan peruntukan umum gedung, spesifikasi ruangan, dan kapasitas."
                  className="w-full rounded-[14px] border border-[#E1E5E1] bg-[#F4F5F2]/40 px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-hidden"
                />
              </div>

              {editingSlug && (
                <fieldset className="space-y-4 rounded-[18px] border border-[#E1E5E1] bg-[#F4F5F2]/50 p-4 sm:col-span-2">
                  <legend className="px-1 text-xs font-bold uppercase tracking-wider text-[#17191B]">Syarat Penggunaan Gedung</legend>
                  <div>
                    <label htmlFor="building-terms" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                      Teks syarat & ketentuan
                    </label>
                    <textarea
                      id="building-terms"
                      name="termsAndConditions"
                      value={form.termsAndConditions}
                      onChange={updateField}
                      rows={6}
                      maxLength={10000}
                      className="w-full rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label htmlFor="building-approval-reference" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#626A6C]">
                      Referensi pengesahan resmi pengelola
                    </label>
                    <input
                      id="building-approval-reference"
                      name="termsApprovalReference"
                      value={form.termsApprovalReference}
                      onChange={updateField}
                      maxLength={160}
                      placeholder="Nomor SK / Surat Keputusan Pengelola"
                      className="w-full min-h-11 rounded-[14px] border border-[#E1E5E1] bg-white px-3.5 py-2 text-sm text-[#17191B] focus:border-[#17191B] focus:outline-hidden"
                    />
                  </div>
                  <label className="flex items-start gap-2 text-xs font-medium text-[#17191B]">
                    <input
                      type="checkbox"
                      name="publishTerms"
                      checked={form.publishTerms}
                      onChange={updateField}
                      disabled={!form.termsAndConditions.trim() || !form.termsApprovalReference.trim()}
                      className="mt-0.5 h-4 w-4 accent-[#245C4D]"
                    />
                    <span>Terbitkan syarat ini secara publik setelah disahkan pimpinan</span>
                  </label>
                </fieldset>
              )}

              <fieldset className="flex flex-wrap gap-x-6 gap-y-3 sm:col-span-2">
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#626A6C]">Kebijakan Akses Layanan</legend>
                <label className="flex items-center gap-2 text-xs font-medium text-[#17191B]">
                  <input
                    type="checkbox"
                    name="isActive"
                    checked={form.isActive}
                    onChange={updateField}
                    className="h-4 w-4 accent-[#245C4D]"
                  />
                  <span>Tampilkan sebagai gedung aktif</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-[#17191B]">
                  <input
                    type="checkbox"
                    name="internalLoanEnabled"
                    checked={form.internalLoanEnabled}
                    onChange={updateField}
                    className="h-4 w-4 accent-[#245C4D]"
                  />
                  <span>Izinkan peminjaman internal Polinela</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-[#17191B]">
                  <input
                    type="checkbox"
                    name="publicRentalEnabled"
                    checked={form.publicRentalEnabled}
                    onChange={updateField}
                    className="h-4 w-4 accent-[#245C4D]"
                  />
                  <span>Izinkan penyewaan pemohon luar kampus</span>
                </label>
              </fieldset>

              <div className="flex flex-wrap gap-3 border-t border-[#E1E5E1] pt-4 sm:col-span-2">
                <Button type="submit" disabled={saving} className="rounded-full font-semibold">
                  {saving ? 'Menyimpan…' : editingSlug ? 'Simpan Perubahan' : 'Tambah Gedung'}
                </Button>
                {editingSlug && (
                  <Button type="button" variant="outline" className="rounded-full" onClick={resetForm}>
                    Batal Ubah
                  </Button>
                )}
              </div>
            </form>
          </section>

          {/* Daftar Gedung Terdaftar */}
          <section aria-labelledby="building-list-title" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="building-list-title" className="font-serif text-lg font-bold text-[#17191B]">
                Daftar Fasilitas Gedung ({buildings.length})
              </h2>
            </div>

            {loading ? (
              <div role="status" className="rounded-[20px] border border-[#E1E5E1] bg-white p-8 text-center text-sm text-[#626A6C]">
                Memuat daftar gedung…
              </div>
            ) : buildings.length === 0 ? (
              <div className="rounded-[20px] border border-dashed border-[#E1E5E1] bg-white p-8 text-center">
                <Building2 size={36} className="mx-auto text-[#626A6C]/40" />
                <h3 className="mt-2 font-serif font-bold text-[#17191B]">Belum Ada Gedung Terdaftar</h3>
                <p className="mt-1 text-sm text-[#626A6C]">
                  Gunakan formulir di atas untuk mendaftarkan fasilitas gedung pertama Anda ke sistem.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {buildings.map((building) => (
                  <div key={building.id} className="flex flex-col justify-between rounded-[20px] border border-[#E1E5E1] bg-white p-5 shadow-xs transition hover:border-[#17191B]/30">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif font-bold text-[#17191B]">{building.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            building.isActive ? 'bg-[#E8F2EE] text-[#173B32]' : 'bg-[#F4F5F2] text-[#626A6C]'
                          }`}
                        >
                          {building.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#626A6C]">
                        {building.slug} {building.location ? `· ${building.location}` : ''}
                      </p>
                      <div className="mt-3 space-y-1 text-xs text-[#3B4042]">
                        <p>Kapasitas: <strong>{building.capacity ? `${building.capacity.toLocaleString('id-ID')} orang` : 'Belum ditentukan'}</strong></p>
                        <p>Fasilitas: <strong>{building.facilities?.length ?? 0} item</strong> · Tarif: <strong>{building.rates?.length ?? 0} aturan</strong></p>
                        <p>
                          Akses: {building.internalLoanEnabled ? '✓ Peminjaman' : '✗ Peminjaman'} ·{' '}
                          {building.publicRentalEnabled ? '✓ Sewa Luar' : '✗ Sewa Luar'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E1E5E1] pt-3">
                      <Button variant="outline" size="sm" className="rounded-full text-xs" onClick={() => editBuilding(building)}>
                        Ubah Data
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'fasilitas' && <FacilitiesPanel />}
      {activeTab === 'tarif' && <RatesPanel />}
      {activeTab === 'blokir' && <BlocksPanel />}
    </div>
  );
}

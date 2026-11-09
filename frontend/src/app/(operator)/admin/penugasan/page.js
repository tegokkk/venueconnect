'use client';

import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { createBuildingAssignment, getAdminBuildings, getBuildingAssignments, removeBuildingAssignment } from '@/lib/api-client';
import InstitutionalAccountsPanel from './institutional-accounts-panel';
import ConfirmDialog from '@/components/ui/confirm-dialog';

const roleLabels = { BUILDING_OFFICER: 'Penjaga Gedung (Pemegang Kunci)' };

export default function BuildingAssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [userEmail, setUserEmail] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [role, setRole] = useState('BUILDING_OFFICER');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [assignmentToRemove, setAssignmentToRemove] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [assigned, buildingList] = await Promise.all([
        getBuildingAssignments(),
        getAdminBuildings({ page: 1, pageSize: 100 })
      ]);
      setAssignments(assigned.data ?? []);
      setBuildings((buildingList.data ?? []).filter((item) => item.isActive));
      setError('');
    } catch (cause) {
      setError(
        cause.status === 401 || cause.status === 403
          ? 'Masuk dengan akun ADMIN Subbagian Rumah Tangga untuk mengelola penugasan.'
          : 'Penugasan belum dapat dimuat. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void reload();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  async function assign(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await createBuildingAssignment({ userEmail: userEmail.trim().toLowerCase(), buildingId, role });
      setNotice('Penugasan tersimpan. Petugas perlu masuk kembali bila peran baru diberikan.');
      setUserEmail('');
      await reload();
    } catch (cause) {
      setError(cause?.message || 'Penugasan gagal disimpan. Periksa email, status verifikasi, dan gedung.');
    } finally {
      setBusy(false);
    }
  }

  async function executeRemove() {
    if (!assignmentToRemove) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await removeBuildingAssignment(assignmentToRemove.id);
      setNotice('Penugasan petugas berhasil dihapus.');
      setAssignmentToRemove(null);
      await reload();
    } catch (cause) {
      setError(cause?.message || 'Penugasan belum dapat dihapus.');
      setAssignmentToRemove(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
        <p className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">
          Subbagian Rumah Tangga · Ruang Kerja ADMIN
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#17191B] sm:text-3xl">
          Akun Institusi &amp; Penugasan Gedung
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[#626A6C]">
          Verifikasi kategori akun sivitas Polinela dan tetapkan kewenangan petugas gedung (Approver / Building Officer).
        </p>
      </header>

      <InstitutionalAccountsPanel />

      <section className="rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
        <h2 className="text-lg font-bold text-[#17191B]">Beri Penugasan Gedung</h2>
        <p className="mt-1 text-sm text-[#626A6C]">
          Otorisasi akun sebagai Dosen atau Pegawai terlebih dahulu pada panel di atas, lalu tetapkan gedung kerja di bawah ini.
        </p>
        <form onSubmit={assign} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-[#17191B]">
            Email Petugas
            <input
              type="email"
              autoComplete="email"
              value={userEmail}
              onChange={(event) => setUserEmail(event.target.value)}
              required
              placeholder="nama@polinela.ac.id"
              className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 font-normal text-[#17191B]"
            />
          </label>
          <label className="block text-sm font-semibold text-[#17191B]">
            Gedung
            <select
              value={buildingId}
              onChange={(event) => setBuildingId(event.target.value)}
              required
              className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 font-normal text-[#17191B]"
            >
              <option value="">Pilih gedung aktif</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-[#17191B]">
            Peran Tugas
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 py-2 font-normal text-[#17191B]"
            >
              {Object.entries(roleLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy || loading}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#17191B] px-5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:opacity-50"
            >
              {busy ? 'Menyimpan…' : 'Simpan Penugasan'}
            </button>
          </div>
        </form>
      </section>

      {error && (
        <p role="alert" className="rounded-[16px] border border-[#991B1B]/25 bg-[#FEE2E2] p-4 text-sm font-medium text-[#991B1B]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-[16px] border border-[#166534]/25 bg-[#DCFCE7] p-4 text-sm font-medium text-[#166534]">
          {notice}
        </p>
      )}

      <section className="rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#17191B]">Daftar Penugasan Aktif</h2>
          <button
            type="button"
            onClick={reload}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>

        {loading ? (
          <p role="status" className="mt-4 text-sm text-[#626A6C]">
            Memuat daftar penugasan…
          </p>
        ) : assignments.length === 0 ? (
          <p className="mt-4 text-sm text-[#626A6C]">Belum ada penugasan petugas gedung yang tercatat.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E1E5E1]">
            {assignments.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div>
                  <p className="font-bold text-[#17191B]">
                    {item.user.name} · <span className="text-[#245C4D]">{item.building.name}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#626A6C]">
                    {item.user.email} · {roleLabels[item.role] ?? item.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignmentToRemove(item)}
                  disabled={busy}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#991B1B]/30 bg-white px-4 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(assignmentToRemove)}
        title="Hapus penugasan petugas?"
        description={
          assignmentToRemove
            ? `Cabut tugas ${roleLabels[assignmentToRemove.role] ?? assignmentToRemove.role} untuk ${assignmentToRemove.user?.name} (${assignmentToRemove.user?.email}) pada ${assignmentToRemove.building?.name}?`
            : ''
        }
        confirmLabel="Ya, hapus penugasan"
        cancelLabel="Batal"
        variant="destructive"
        busy={busy}
        onConfirm={executeRemove}
        onCancel={() => setAssignmentToRemove(null)}
      />
    </div>
  );
}

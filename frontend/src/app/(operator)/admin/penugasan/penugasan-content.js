'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users
} from 'lucide-react';
import {
  createBuildingAssignment,
  getAdminAccounts,
  getAdminBuildings,
  getBuildingAssignments,
  removeBuildingAssignment
} from '@/lib/api-client';
import InstitutionalAccountsPanel from './institutional-accounts-panel';
import IdentityReviewPanel from './identity-review-panel';
import ConfirmDialog from '@/components/ui/confirm-dialog';

const DEFAULT_ROLE_LABELS = {
  APPROVER: 'Pejabat Penyetuju',
  BUILDING_OFFICER: 'Penjaga Gedung (Pemegang Kunci)'
};

const ROLE_BADGE_LABELS = {
  ADMIN: 'Pengelola Rumah Tangga',
  APPROVER: 'Pejabat Penyetuju',
  PAYMENT_VERIFIER: 'BLU',
  BUILDING_OFFICER: 'Pemegang Kunci Gedung',
  MEMBER: 'Pemohon'
};

const CATEGORY_BADGE_LABELS = {
  MAHASISWA: 'Mahasiswa',
  DOSEN_PEGAWAI: 'Dosen / Pegawai',
  UMUM: 'Masyarakat Umum'
};

function isPolinelaEmail(email = '') {
  const lower = String(email).toLowerCase();
  return lower.endsWith('@polinela.ac.id') || lower.endsWith('.polinela.ac.id');
}

function isEligibleForAssignment(account) {
  if (!account?.isActive || !account?.emailVerified || account.userType !== 'INTERNAL') return false;
  if (!isPolinelaEmail(account.email)) return false;
  const roles = Array.isArray(account.roles) ? account.roles : [];
  return (
    account.accountCategory === 'DOSEN_PEGAWAI' ||
    roles.some((r) => ['BUILDING_OFFICER', 'APPROVER', 'ADMIN'].includes(r))
  );
}

function isStaffOrOperatorAccount(account) {
  const roles = Array.isArray(account?.roles) ? account.roles : [];
  return (
    account?.accountCategory === 'DOSEN_PEGAWAI' ||
    roles.some((r) => ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'].includes(r))
  );
}

export default function BuildingAssignmentsContent({ roleLabels = DEFAULT_ROLE_LABELS }) {
  const [pageMenu, setPageMenu] = useState('ASSIGNMENTS');
  const [accountSubMenu, setAccountSubMenu] = useState('OFFICERS');
  const [assignments, setAssignments] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [accounts, setAccounts] = useState([]);

  const [userEmail, setUserEmail] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [role, setRole] = useState('BUILDING_OFFICER');
  const [filterEmail, setFilterEmail] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [prefillAuthEmail, setPrefillAuthEmail] = useState('');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [assignmentToRemove, setAssignmentToRemove] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [assigned, buildingList, accountList] = await Promise.all([
        getBuildingAssignments(),
        getAdminBuildings({ page: 1, pageSize: 100 }),
        getAdminAccounts()
      ]);
      setAssignments(assigned.data ?? []);
      setBuildings((buildingList.data ?? []).filter((item) => item.isActive));
      setAccounts(accountList.data ?? []);
      setError('');
    } catch (cause) {
      setError(
        cause.status === 401 || cause.status === 403
          ? 'Masuk dengan akun ADMIN Subbagian Rumah Tangga untuk mengelola penugasan.'
          : 'Penugasan dan daftar akun belum dapat dimuat. Silakan coba lagi.'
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

  const eligibleAccounts = useMemo(
    () => accounts.filter(isEligibleForAssignment),
    [accounts]
  );

  const keyHolderAccounts = useMemo(
    () => eligibleAccounts.filter((acc) => acc.roles?.includes('BUILDING_OFFICER')),
    [eligibleAccounts]
  );

  const otherStaffAccounts = useMemo(
    () => eligibleAccounts.filter((acc) => !acc.roles?.includes('BUILDING_OFFICER')),
    [eligibleAccounts]
  );

  const operatorAccounts = useMemo(
    () => accounts.filter(isStaffOrOperatorAccount),
    [accounts]
  );

  const applicantAccounts = useMemo(
    () =>
      accounts.filter((acc) => {
        const roles = Array.isArray(acc.roles) ? acc.roles : [];
        return (
          roles.includes('MEMBER') ||
          Boolean(acc.accountCategory) ||
          !roles.some((r) => ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'].includes(r))
        );
      }),
    [accounts]
  );

  const assignedUsersForFilter = useMemo(() => {
    const map = new Map();
    for (const item of assignments) {
      if (item.user?.email && !map.has(item.user.email)) {
        map.set(item.user.email, item.user.name || item.user.email);
      }
    }
    return [...map.entries()];
  }, [assignments]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      if (filterEmail && item.user?.email !== filterEmail) return false;
      if (filterRole && item.role !== filterRole) return false;
      return true;
    });
  }, [assignments, filterEmail, filterRole]);

  async function assign(event) {
    event.preventDefault();
    if (busy || !userEmail || !buildingId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await createBuildingAssignment({ userEmail: userEmail.trim().toLowerCase(), buildingId, role });
      setNotice('Penugasan gedung berhasil disimpan. Petugas perlu masuk kembali bila peran baru diberikan.');
      setBuildingId('');
      await reload();
    } catch (cause) {
      setError(cause?.message || 'Penugasan gagal disimpan. Periksa akun petugas, status verifikasi, dan gedung.');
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

  function handleQuickAssignFromAccount(account) {
    setUserEmail(account.email);
    setRole(account.roles?.includes('APPROVER') && !account.roles?.includes('BUILDING_OFFICER') ? 'APPROVER' : 'BUILDING_OFFICER');
    setPageMenu('ASSIGNMENTS');
    setNotice(`Akun ${account.name} (${account.email}) dipilih. Silakan pilih gedung lalu klik Simpan Penugasan.`);
    setError('');
  }

  function handleQuickAuthorize(account) {
    setPrefillAuthEmail(account.email);
  }

  const displayedAccounts = accountSubMenu === 'OFFICERS' ? operatorAccounts : applicantAccounts;

  return (
    <div className="space-y-5">
      {/* Header + 2 Main Page Menu Tabs */}
      <header className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-[#17191B] sm:text-lg">
              Penugasan Gedung &amp; Akun Tersedia
            </h1>
            <p className="mt-0.5 text-xs text-[#626A6C]">
              Pilih akun pemegang kunci gedung melalui dropdown untuk memberi penugasan, atau kelola seluruh akun yang tersedia.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Menu halaman penugasan dan akun"
            className="inline-flex rounded-xl border border-[#E1E5E1] bg-[#F4F5F2] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pageMenu === 'ASSIGNMENTS'}
              onClick={() => setPageMenu('ASSIGNMENTS')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                pageMenu === 'ASSIGNMENTS'
                  ? 'bg-[#17191B] text-white shadow-xs'
                  : 'text-[#505759] hover:text-[#17191B]'
              }`}
            >
              <KeyRound size={13} aria-hidden="true" />
              <span>Penugasan Gedung ({assignments.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pageMenu === 'ACCOUNTS'}
              onClick={() => setPageMenu('ACCOUNTS')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                pageMenu === 'ACCOUNTS'
                  ? 'bg-[#17191B] text-white shadow-xs'
                  : 'text-[#505759] hover:text-[#17191B]'
              }`}
            >
              <Users size={13} aria-hidden="true" />
              <span>Akun Tersedia ({accounts.length})</span>
            </button>
          </div>
        </div>
      </header>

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

      {/* MENU 1: PENUGASAN GEDUNG */}
      {pageMenu === 'ASSIGNMENTS' ? (
        <>
          <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#17191B]">Beri Penugasan Gedung</h2>
                <p className="mt-0.5 text-xs text-[#626A6C]">
                  Pilih akun pemegang kunci gedung / petugas dari dropdown tanpa perlu mengetik alamat email secara manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPageMenu('ACCOUNTS')}
                className="text-xs font-bold text-[#245C4D] hover:underline"
              >
                Lihat Semua Akun Tersedia →
              </button>
            </div>

            <form onSubmit={assign} className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-[#17191B]">
                Akun Pemegang Kunci / Petugas
                <select
                  aria-label="Pilih akun pemegang kunci atau petugas"
                  value={userEmail}
                  onChange={(event) => setUserEmail(event.target.value)}
                  required
                  className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#D9DFD9] bg-white px-3.5 py-2 text-sm font-normal text-[#17191B] focus:border-[#245C4D] focus:outline-none"
                >
                  <option value="">
                    {loading
                      ? 'Memuat daftar akun petugas…'
                      : eligibleAccounts.length === 0
                        ? 'Belum ada akun petugas yang terotorisasi'
                        : 'Pilih akun pemegang kunci / petugas'}
                  </option>
                  {keyHolderAccounts.length > 0 && (
                    <optgroup label="Pemegang Kunci / Penjaga Gedung">
                      {keyHolderAccounts.map((acc) => (
                        <option key={acc.id} value={acc.email}>
                          {acc.name} — {acc.email}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherStaffAccounts.length > 0 && (
                    <optgroup label="Dosen / Pegawai & Pengelola Institusi">
                      {otherStaffAccounts.map((acc) => (
                        <option key={acc.id} value={acc.email}>
                          {acc.name} — {acc.email}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>

              <label className="block text-sm font-semibold text-[#17191B]">
                Gedung
                <select
                  aria-label="Pilih gedung aktif"
                  value={buildingId}
                  onChange={(event) => setBuildingId(event.target.value)}
                  required
                  className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#D9DFD9] bg-white px-3.5 py-2 text-sm font-normal text-[#17191B] focus:border-[#245C4D] focus:outline-none"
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
                  aria-label="Pilih peran tugas"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-[12px] border border-[#D9DFD9] bg-white px-3.5 py-2 text-sm font-normal text-[#17191B] focus:border-[#245C4D] focus:outline-none"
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
                  disabled={busy || loading || !userEmail || !buildingId}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#17191B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#245C4D] disabled:opacity-50"
                >
                  {busy ? 'Menyimpan…' : 'Simpan Penugasan'}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-col gap-3 border-b border-[#E8ECE8] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#17191B]">Daftar Penugasan Aktif</h2>
                <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
                  {filteredAssignments.length} tugas
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter penugasan berdasarkan petugas"
                  value={filterEmail}
                  onChange={(event) => setFilterEmail(event.target.value)}
                  className="h-9 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none"
                >
                  <option value="">Semua Petugas</option>
                  {assignedUsersForFilter.map(([emailVal, nameVal]) => (
                    <option key={emailVal} value={emailVal}>
                      {nameVal}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter penugasan berdasarkan peran"
                  value={filterRole}
                  onChange={(event) => setFilterRole(event.target.value)}
                  className="h-9 rounded-lg border border-[#D9DFD9] bg-white px-2.5 text-xs font-semibold text-[#17191B] focus:border-[#245C4D] focus:outline-none"
                >
                  <option value="">Semua Peran</option>
                  {Object.entries(roleLabels).map(([val, lbl]) => (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>

            {loading ? (
              <p role="status" className="mt-4 text-sm text-[#626A6C]">
                Memuat daftar penugasan…
              </p>
            ) : filteredAssignments.length === 0 ? (
              <p className="mt-4 text-sm text-[#626A6C]">Belum ada penugasan petugas gedung pada filter ini.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[#E1E5E1]">
                {filteredAssignments.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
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
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#991B1B]/30 bg-white px-3.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        /* MENU 2: AKUN TERSEDIA & OTORISASI */
        <>
          <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-col gap-3 border-b border-[#E8ECE8] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#17191B]">Daftar Akun yang Tersedia</h2>
                <p className="mt-0.5 text-xs text-[#626A6C]">
                  Pilih tab di samping untuk melihat daftar akun petugas/pemegang kunci maupun akun pemohon yang terdaftar.
                </p>
              </div>

              {/* 2 Sub-Menu Tabs for Available Accounts */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="tablist"
                  aria-label="Kategori akun tersedia"
                  className="inline-flex rounded-xl border border-[#E1E5E1] bg-[#F4F5F2] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={accountSubMenu === 'OFFICERS'}
                    onClick={() => setAccountSubMenu('OFFICERS')}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      accountSubMenu === 'OFFICERS'
                        ? 'bg-[#245C4D] text-white shadow-xs'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    <ShieldCheck size={12} aria-hidden="true" />
                    <span>Petugas &amp; Pemegang Kunci ({operatorAccounts.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={accountSubMenu === 'APPLICANTS'}
                    onClick={() => setAccountSubMenu('APPLICANTS')}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      accountSubMenu === 'APPLICANTS'
                        ? 'bg-[#245C4D] text-white shadow-xs'
                        : 'text-[#505759] hover:text-[#17191B]'
                    }`}
                  >
                    <UserCheck size={12} aria-hidden="true" />
                    <span>Pemohon &amp; Sivitas ({applicantAccounts.length})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>

            {loading ? (
              <p role="status" className="mt-4 text-sm text-[#626A6C]">
                Memuat daftar akun…
              </p>
            ) : displayedAccounts.length === 0 ? (
              <p className="mt-4 text-sm text-[#626A6C]">Belum ada akun pada kategori ini.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[#E1E5E1]">
                {displayedAccounts.map((acc) => {
                  const canAssign = isEligibleForAssignment(acc);
                  const canAuthorize = isPolinelaEmail(acc.email) && !acc.roles?.includes('ADMIN');
                  return (
                    <li
                      key={acc.id}
                      className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-[#17191B]">{acc.name}</p>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              acc.isActive
                                ? 'bg-[#E8F6EE] text-[#166534]'
                                : 'bg-[#FDECEB] text-[#B42318]'
                            }`}
                          >
                            {acc.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                          {acc.emailVerified && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#F4F5F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#505759]">
                              <CheckCircle2 size={10} className="text-[#245C4D]" aria-hidden="true" />
                              <span>Terverifikasi</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-[#245C4D]">{acc.email}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {(acc.roles || []).map((r) => (
                            <span
                              key={r}
                              className="rounded-md border border-[#C8D9D3] bg-[#E8F2EE] px-2 py-0.5 font-semibold text-[#173B32]"
                            >
                              {ROLE_BADGE_LABELS[r] || r}
                            </span>
                          ))}
                          {acc.accountCategory && (
                            <span className="rounded-md border border-[#D9DFD9] bg-[#F8F9F7] px-2 py-0.5 font-semibold text-[#505759]">
                              {CATEGORY_BADGE_LABELS[acc.accountCategory] || acc.accountCategory}
                            </span>
                          )}
                          {acc.assignmentCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#D9DFD9] bg-white px-2 py-0.5 font-semibold text-[#17191B]">
                              <Building2 size={10} className="text-[#245C4D]" aria-hidden="true" />
                              <span>{acc.assignmentCount} gedung</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canAssign && (
                          <button
                            type="button"
                            onClick={() => handleQuickAssignFromAccount(acc)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#245C4D] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#173B32]"
                          >
                            <KeyRound size={12} aria-hidden="true" />
                            <span>Tugaskan Gedung</span>
                          </button>
                        )}
                        {canAuthorize && (
                          <button
                            type="button"
                            onClick={() => handleQuickAuthorize(acc)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                          >
                            <span>Otorisasi</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <InstitutionalAccountsPanel
            key={prefillAuthEmail || 'default'}
            prefillEmail={prefillAuthEmail}
            onUpdated={reload}
          />
          <IdentityReviewPanel />
        </>
      )}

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

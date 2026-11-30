'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { authorizeInstitutionalAccount, getInstitutionalAccount, setInstitutionalAccountActive } from '@/lib/api-client';

const categoryLabels = {
  MAHASISWA: 'Sivitas Akademika (Mahasiswa)',
  DOSEN_PEGAWAI: 'Sivitas Akademika (Dosen & Teknisi)',
  PAYMENT_VERIFIER: 'BLU (Badan Layanan Umum)'
};

export default function InstitutionalAccountsPanel({ prefillEmail = '', onUpdated = null }) {
  const [email, setEmail] = useState(() => prefillEmail.trim().toLowerCase());
  const [account, setAccount] = useState(null);
  const [category, setCategory] = useState('DOSEN_PEGAWAI');
  const [reference, setReference] = useState('');
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(() => Boolean(prefillEmail.trim()));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const target = prefillEmail.trim().toLowerCase();
    if (!target) return;
    let cancelled = false;
    getInstitutionalAccount(target)
      .then((result) => {
        if (cancelled) return;
        if (!result.data) {
          setError('Akun belum ditemukan. Pengguna perlu mendaftar dan memverifikasi emailnya terlebih dahulu.');
        } else {
          setAccount(result.data);
        }
      })
      .catch((cause) => {
        if (!cancelled) setError(cause.message || 'Akun belum dapat dicari.');
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [prefillEmail]);

  async function lookup(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    setAccount(null);
    try {
      const result = await getInstitutionalAccount(email.trim().toLowerCase());
      if (!result.data) {
        throw new Error('Akun belum ditemukan. Pengguna perlu mendaftar dan memverifikasi emailnya terlebih dahulu.');
      }
      setAccount(result.data);
    } catch (cause) {
      setError(cause.message || 'Akun belum dapat dicari.');
    } finally {
      setBusy(false);
    }
  }

  async function update(action) {
    if (!account || !attested || !reference.trim() || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (action === 'authorize') {
        const result = await authorizeInstitutionalAccount({
          email: account.email,
          category,
          verificationReference: reference.trim()
        });
        setAccount(result.data);
        setNotice('Kategori akun berhasil disimpan. Pengguna perlu masuk kembali agar perubahan aktif.');
      } else {
        const nextActive = !account.isActive;
        await setInstitutionalAccountActive(account.id, {
          isActive: nextActive,
          verificationReference: reference.trim()
        });
        setAccount((current) => ({ ...current, isActive: nextActive }));
        setNotice(nextActive ? 'Akun diaktifkan kembali.' : 'Akun dinonaktifkan dan seluruh sesi aktif dicabut.');
      }
      setReference('');
      setAttested(false);
      onUpdated?.();
    } catch (cause) {
      setError(cause.message || 'Perubahan akun belum dapat disimpan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-2xs">
      <h2 className="text-lg font-bold text-[#17191B]">Otorisasi Akun Institusi</h2>
      <p className="mt-1 text-sm leading-relaxed text-[#626A6C]">
        Cari akun yang sudah mendaftar dan memverifikasi alamat emailnya. Periksa status mahasiswa, pegawai, atau surat tugas verifier pada sumber resmi sebelum memberikan otorisasi.
      </p>

      <form onSubmit={lookup} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1 text-sm font-semibold text-[#17191B]">
          Alamat Email Pengguna
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            placeholder="nama@polinela.ac.id"
            className="mt-1.5 block min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 font-normal text-[#17191B]"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#17191B] bg-white px-5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
        >
          <Search size={15} aria-hidden="true" />
          <span>Cari Akun</span>
        </button>
      </form>

      {account && (
        <div className="mt-5 space-y-4 rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-5">
          <div className="space-y-1 text-sm text-[#626A6C]">
            <p className="text-base font-bold text-[#17191B]">
              {account.name} · <span className="font-mono text-sm text-[#245C4D]">{account.email}</span>
            </p>
            <p>
              Status email: <strong>{account.emailVerified ? 'Terverifikasi' : 'Belum terverifikasi'}</strong> · Status akun:{' '}
              <strong>{account.isActive ? 'Aktif' : 'Nonaktif'}</strong>
            </p>
            <p>
              Kategori saat ini: <strong>{account.accountCategory ?? 'Belum ditetapkan'}</strong> · Peran:{' '}
              <strong>{account.roles.length ? account.roles.join(', ') : 'Pemohon umum'}</strong>
            </p>
          </div>

          <label className="block text-sm font-semibold text-[#17191B]">
            Kategori atau Peran yang Telah Diverifikasi
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="mt-1.5 block min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 font-normal text-[#17191B]"
            >
              {Object.entries(categoryLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-semibold text-[#17191B]">
            Referensi Pemeriksaan Resmi (Minimal 6 karakter)
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              minLength={6}
              maxLength={150}
              placeholder="Contoh: SK-RT-2026-014 atau NIM/NIP terverifikasi"
              className="mt-1.5 block min-h-11 w-full rounded-[12px] border border-[#E1E5E1] bg-white px-3.5 font-normal text-[#17191B]"
            />
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#17191B]">
            <input
              type="checkbox"
              checked={attested}
              onChange={(event) => setAttested(event.target.checked)}
              className="mt-1 h-4 w-4 accent-[#17191B]"
            />
            <span>Saya telah memeriksa identitas dan kewenangan akun ini pada sumber institusi yang sah.</span>
          </label>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => update('authorize')}
              disabled={busy || !account.isActive || !account.emailVerified || !attested || reference.trim().length < 6}
              className="inline-flex min-h-11 items-center rounded-full bg-[#17191B] px-5 text-sm font-semibold text-white hover:bg-[#2F3336] disabled:opacity-50"
            >
              Simpan Otorisasi
            </button>
            <button
              type="button"
              onClick={() => update('status')}
              disabled={busy || !attested || reference.trim().length < 6}
              className="inline-flex min-h-11 items-center rounded-full border border-[#991B1B]/30 bg-white px-5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50"
            >
              {account.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Kembali'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-[14px] border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-sm font-medium text-[#991B1B]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-[14px] border border-[#166534]/25 bg-[#DCFCE7] p-3.5 text-sm font-medium text-[#166534]">
          {notice}
        </p>
      )}
    </section>
  );
}

'use client';

import { useState } from 'react';
import { useSWRConfig } from 'swr';
import { authClient } from '@/lib/auth-client';
import { normalizeWhatsApp, WHATSAPP_HELP, WHATSAPP_ERROR } from '@/lib/whatsapp.mjs';

export default function ProfileContactForm({ profile, onSaved }) {
  const { mutate } = useSWRConfig();
  const [phone, setPhone] = useState(profile.phone || '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setError('');
    setNotice('');
    const normalized = normalizeWhatsApp(phone);
    if (!normalized) {
      setError(WHATSAPP_ERROR);
      return;
    }
    setPending(true);
    try {
      const result = await authClient.updateUser({ phone: normalized });
      if (result.error) throw result.error;
      onSaved({ ...profile, phone: normalized });
      setPhone(normalized);
      setNotice('Nomor WhatsApp berhasil disimpan.');
      // Discard the cached contact so the next application uses the saved number.
      void mutate('me-profile-session').catch(() => {});
    } catch {
      setError('Nomor WhatsApp belum dapat disimpan. Silakan coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-6">
      <h2 className="text-sm font-bold text-[#17191B]">Kontak WhatsApp</h2>
      <p className="mt-1 text-xs text-[#626A6C]">Nomor WhatsApp wajib dilengkapi sebelum mengirim pengajuan.</p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div>
          <label htmlFor="profile-phone" className="block text-sm font-semibold text-[#17191B]">Nomor WhatsApp (wajib)</label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            maxLength={40}
            value={phone}
            onChange={(event) => { setPhone(event.target.value); setError(''); setNotice(''); }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'profile-phone-help profile-phone-error' : 'profile-phone-help'}
            placeholder="081234567890"
            className="mt-1.5 min-h-11 w-full rounded-xl border border-[#D9DFD9] px-3 text-base text-[#17191B] sm:text-sm"
          />
          <p id="profile-phone-help" className="mt-1.5 text-xs text-[#626A6C]">{WHATSAPP_HELP}</p>
        </div>
        {error && <p id="profile-phone-error" role="alert" className="text-sm text-[#991B1B]">{error}</p>}
        {notice && <p role="status" className="text-sm text-[#166534]">{notice}</p>}
        <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-[#17191B] px-4 text-sm font-semibold text-white hover:bg-[#245C4D] disabled:opacity-50">
          {pending ? 'Menyimpan…' : 'Simpan Nomor WhatsApp'}
        </button>
      </form>
    </section>
  );
}

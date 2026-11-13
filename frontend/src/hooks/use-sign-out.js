'use client';

import { useRef, useState } from 'react';
import { authClient } from '@/lib/auth-client';

export function useSignOut(destination = '/masuk') {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function signOut() {
    if (busy.current) return;
    busy.current = true;
    setPending(true); setError('');
    try {
      const result = await authClient.signOut();
      if (result.error) throw result.error;
      // A document navigation also discards the Next router's private page cache.
      window.location.replace(destination);
    } catch {
      setError('Belum berhasil keluar. Periksa koneksi lalu coba lagi.');
    } finally {
      busy.current = false; setPending(false);
    }
  }
  return { signOut, pending, error };
}

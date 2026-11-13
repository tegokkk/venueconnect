'use client';

import { SWRConfig } from 'swr';
import { authClient } from '@/lib/auth-client';

export default function SessionCacheBoundary({ children }) {
  const { data } = authClient.useSession();
  const scope = data?.session?.id ? `${data.user.id}:${data.session.id}` : 'anonymous';
  // Unmount private component state and discard cached responses on every session
  // change, including logout in another tab. Old requests retain the old cache.
  return <SWRConfig key={scope} value={{ provider: () => new Map() }}>{children}</SWRConfig>;
}

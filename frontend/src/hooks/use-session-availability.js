'use client';

import { authClient } from '@/lib/auth-client';

export function useSessionAvailability() {
  const { data } = authClient.useSession();
  return Boolean(data?.user?.id);
}

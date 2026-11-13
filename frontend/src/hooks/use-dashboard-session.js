'use client';

import { ApiRequestError } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';

export function useDashboardSession() {
  const { data, error, isPending, refetch } = authClient.useSession();
  if (isPending) return { isPending, refetch };
  if (data?.user?.id && data?.session?.id && !error) {
    return { scope: `session:${data.user.id}:${data.session.id}`, refetch };
  }

  return { error: error ?? new ApiRequestError('Sesi tidak tersedia.', 401), refetch };
}

export function isDashboardAccessError(error) {
  return error?.status === 401 || error?.status === 403;
}

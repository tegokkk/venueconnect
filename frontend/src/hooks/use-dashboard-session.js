'use client';

import { ApiRequestError } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';

const developmentUserId = process.env.NODE_ENV === 'development'
  ? process.env.NEXT_PUBLIC_DEV_USER_ID
  : undefined;

export function useDashboardSession() {
  const { data, error, isPending, refetch } = authClient.useSession();
  // The development override takes precedence in the API client and backend.
  if (developmentUserId) return { scope: `development:${developmentUserId}`, refetch };
  if (isPending) return { isPending, refetch };
  if (data?.user?.id && data?.session?.id && !error) {
    return { scope: `session:${data.user.id}:${data.session.id}`, refetch };
  }

  return { error: error ?? new ApiRequestError('Sesi tidak tersedia.', 401), refetch };
}

export function isDashboardAccessError(error) {
  return error?.status === 401 || error?.status === 403;
}

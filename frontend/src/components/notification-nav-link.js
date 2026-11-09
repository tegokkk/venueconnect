'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import { getCurrentUser, getNotifications } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';

const UPDATED_EVENT = 'venueconnect:notifications-updated';
const OPERATOR_ROLES = ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'];

export default function NotificationNavLink({ className = '', compact = false, href = '', iconSize = 16 }) {
  const { data: authSession } = authClient.useSession();
  const activeUserId = authSession?.user?.id || null;

  const { data: mePayload } = useSWR(
    activeUserId ? ['me-profile-session', activeUserId] : null,
    () => getCurrentUser(),
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  const userRoles = Array.isArray(mePayload?.data?.roles) ? mePayload.data.roles : [];
  const isOperator = userRoles.some((r) => OPERATOR_ROLES.includes(r));
  const resolvedHref = href || (isOperator ? '/admin/notifikasi' : '/notifikasi');

  const [unreadState, setUnreadState] = useState({ userId: null, count: 0 });
  const unreadCount = unreadState.userId === activeUserId ? unreadState.count : 0;
  const requestRef = useRef(null);

  const refreshUnreadCount = useCallback(async () => {
    if (!activeUserId || document.visibilityState === 'hidden') return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const response = await getNotifications({ page: 1, pageSize: 1, signal: controller.signal });
      if (!controller.signal.aborted && response.success && Number.isInteger(response.meta?.unreadCount)) {
        setUnreadState({ userId: activeUserId, count: response.meta.unreadCount });
      }
    } catch (error) {
      if (!controller.signal.aborted && (error?.status === 401 || error?.status === 403)) {
        setUnreadState({ userId: activeUserId, count: 0 });
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
    }
  }, [activeUserId]);

  useEffect(() => {
    if (!activeUserId) {
      return undefined;
    }
    const initialRefresh = window.setTimeout(refreshUnreadCount, 0);
    const interval = window.setInterval(refreshUnreadCount, 30_000);
    window.addEventListener('focus', refreshUnreadCount);
    document.addEventListener('visibilitychange', refreshUnreadCount);
    window.addEventListener(UPDATED_EVENT, refreshUnreadCount);

    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshUnreadCount);
      document.removeEventListener('visibilitychange', refreshUnreadCount);
      window.removeEventListener(UPDATED_EVENT, refreshUnreadCount);
      requestRef.current?.abort();
    };
  }, [activeUserId, refreshUnreadCount]);

  if (!activeUserId) {
    return null;
  }

  const accessibleLabel = unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi';

  return (
    <Link
      href={resolvedHref}
      aria-label={accessibleLabel}
      className={`inline-flex items-center justify-center gap-1.5 ${className}`}
    >
      <Bell size={iconSize} aria-hidden="true" className="shrink-0" />
      <span className={compact ? 'sr-only' : undefined}>Notifikasi</span>
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold leading-none text-white"
        >
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  );
}

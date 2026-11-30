'use client';

import Link from 'next/link';
import useSWR from 'swr';
import { useDashboardSession } from '@/hooks/use-dashboard-session';
import { canAccessOperatorPath } from '@/lib/auth-navigation.mjs';
import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  RotateCcw,
  Clock,
  Inbox,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { getCurrentUser, getNotifications, markNotificationRead } from '@/lib/api-client';
import { formatBookingDate } from '@/lib/booking-display';

export default function AdminNotificationsPage() {
  const { scope } = useDashboardSession();
  const { data: operatorProfile } = useSWR(scope ? ['me-profile-session', scope] : null, getCurrentUser);
  const canVerify = canAccessOperatorPath('/admin/pembayaran', operatorProfile?.data?.roles);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState('');
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getNotifications({ page, pageSize: 20 })
      .then((response) => {
        if (cancelled) return;
        if (!response.success || !Array.isArray(response.data)) {
          throw new Error('Respons notifikasi tidak valid.');
        }
        setItems(response.data);
        setMeta(response.meta ?? null);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setActionError('');
    setReloadKey((value) => value + 1);
  };

  const handleMarkRead = async (notification) => {
    setSavingId(notification.id);
    setActionError('');
    try {
      const response = await markNotificationRead(notification.id);
      if (!response.success) throw new Error('Notifikasi gagal diperbarui.');
      setItems((current) =>
        current.map((item) => (item.id === notification.id ? response.data : item))
      );
      window.dispatchEvent(new Event('venueconnect:notifications-updated'));
    } catch {
      setActionError('Status notifikasi belum dapat diperbarui. Silakan coba lagi.');
    } finally {
      setSavingId(null);
    }
  };

  const handleMarkAllVisibleRead = async () => {
    const unreadItems = items.filter((n) => !n.readAt);
    if (!unreadItems.length) return;
    setActionError('');
    try {
      await Promise.all(unreadItems.map((n) => markNotificationRead(n.id)));
      reload();
      window.dispatchEvent(new Event('venueconnect:notifications-updated'));
    } catch {
      setActionError('Sebagian notifikasi belum dapat diperbarui.');
    }
  };

  const unreadCount = meta?.unreadCount ?? items.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D9DFD9] bg-white p-5 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#245C4D] text-white">
            <Bell size={18} aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[#17191B] sm:text-xl">
                Kotak Masuk Notifikasi Operasional
              </h1>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  {unreadCount} Belum Dibaca
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#626A6C] sm:text-sm">
              Pemberitahuan pengajuan baru, perbaikan berkas mahasiswa, antrean persetujuan, dan verifikasi pembayaran sewa.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {items.some((n) => !n.readAt) && (
            <button
              type="button"
              onClick={handleMarkAllVisibleRead}
              disabled={loading}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#C8D9D3] bg-[#E8F2EE] px-3.5 py-1.5 text-xs font-semibold text-[#173B32] hover:bg-[#D5E7E0] disabled:opacity-50"
            >
              <CheckCheck size={14} aria-hidden="true" />
              <span>Tandai Halaman Ini Dibaca</span>
            </button>
          )}
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
          >
            <RotateCcw
              size={14}
              className={loading ? 'animate-spin text-[#245C4D]' : 'text-[#626A6C]'}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </button>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#991B1B]"
        >
          <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* List Container */}
      <section
        aria-label="Daftar notifikasi petugas"
        className="overflow-hidden rounded-2xl border border-[#D9DFD9] bg-white shadow-2xs"
      >
        {loading ? (
          <div role="status" className="flex flex-col items-center justify-center p-12 text-[#626A6C]">
            <span
              className="h-6 w-6 animate-spin rounded-full border-2 border-[#245C4D] border-t-transparent"
              aria-hidden="true"
            />
            <p className="mt-3 text-xs font-semibold">Memuat notifikasi petugas...</p>
          </div>
        ) : error ? (
          <div role="alert" className="p-10 text-center">
            <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-[#FEF3C7] text-[#854D0E]">
              <AlertCircle size={22} aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[#17191B]">Notifikasi Belum Dapat Dimuat</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-[#626A6C]">
              Periksa koneksi jaringan atau muat ulang halaman beberapa saat lagi.
            </p>
            <button
              type="button"
              onClick={reload}
              className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#17191B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245C4D]"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 text-center">
            <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[#F4F5F2] text-[#626A6C]">
              <Inbox size={24} aria-hidden="true" />
            </div>
            <h2 className="text-sm font-bold text-[#17191B]">Belum Ada Pemberitahuan</h2>
            <p className="mt-1 max-w-xs text-xs text-[#626A6C]">
              Pemberitahuan mengenai pengajuan baru, perbaikan berkas, atau pembayaran akan tampil di sini.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E8ECE9]">
            {items.map((notification) => {
              const isUnread = !notification.readAt;
              let targetHref = null;
              let targetLabel = 'Buka Detail Pengajuan';
              if (notification.resourceType === 'Booking' && notification.resourceId) {
                targetHref = `/admin/pengajuan/${notification.resourceId}`;
                targetLabel = 'Periksa Pengajuan';
              } else if (notification.resourceType === 'Payment') {
                targetHref = canVerify ? '/admin/pembayaran' : null;
                targetLabel = 'Buka Antrean Pembayaran';
              } else if (notification.resourceType === 'IdentityVerification') {
                targetHref = operatorProfile?.data?.roles?.includes('ADMIN') ? '/admin/penugasan' : null;
                targetLabel = 'Periksa Identitas Sivitas';
              }

              return (
                <li
                  key={notification.id}
                  className={`flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                    isUnread ? 'bg-[#E8F2EE]/45' : 'bg-white hover:bg-[#F9FAF9]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      {isUnread && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#245C4D]"
                          aria-label="Belum dibaca"
                        />
                      )}
                      <h2
                        className={`text-xs sm:text-sm ${
                          isUnread ? 'font-bold text-[#17191B]' : 'font-semibold text-[#3B4042]'
                        }`}
                      >
                        {notification.title}
                      </h2>
                    </div>
                    <p className="text-xs leading-relaxed text-[#4F5658] sm:text-sm">
                      {notification.body}
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5 font-mono text-[11px] text-[#626A6C]">
                      <Clock size={11} aria-hidden="true" />
                      <span>{formatBookingDate(notification.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {targetHref && (
                      <Link
                        href={targetHref}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#17191B] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
                      >
                        <span>{targetLabel}</span>
                        <ExternalLink size={12} aria-hidden="true" />
                      </Link>
                    )}
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notification)}
                        disabled={savingId === notification.id}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#D9DFD9] bg-white px-3 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
                      >
                        <CheckCheck size={13} aria-hidden="true" />
                        <span>{savingId === notification.id ? 'Memproses...' : 'Tandai Dibaca'}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Pagination */}
      {meta?.totalPages > 1 && (
        <nav aria-label="Navigasi halaman notifikasi" className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex min-h-9 items-center rounded-xl border border-[#D9DFD9] bg-white px-3.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <span className="px-2 text-xs font-semibold text-[#626A6C]">
            Halaman {page} dari {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages || loading}
            onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
            className="inline-flex min-h-9 items-center rounded-xl border border-[#D9DFD9] bg-white px-3.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
          >
            Berikutnya
          </button>
        </nav>
      )}
    </div>
  );
}


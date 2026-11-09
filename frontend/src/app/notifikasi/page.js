'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  RotateCcw,
  Clock,
  Inbox,
  AlertCircle,
  ArrowLeft,
  LogIn
} from 'lucide-react';
import { getCurrentUser, getNotifications, markNotificationRead } from '@/lib/api-client';
import { formatBookingDate } from '@/lib/booking-display';

const OPERATOR_ROLES = ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'];

export default function NotificationInboxPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState('');
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getNotifications({ page, pageSize: 20 }),
      getCurrentUser().catch(() => null)
    ])
      .then(([response, meResponse]) => {
        if (cancelled) return;
        if (!response.success || !Array.isArray(response.data)) throw new Error('Respons notifikasi tidak valid.');
        setItems(response.data);
        setMeta(response.meta ?? null);
        if (meResponse?.data) {
          setUserProfile(meResponse.data);
          const roles = Array.isArray(meResponse.data.roles) ? meResponse.data.roles : [];
          if (roles.some((r) => OPERATOR_ROLES.includes(r))) {
            router.replace('/admin/notifikasi');
            return;
          }
        }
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
  }, [page, reloadKey, router]);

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
      setItems((current) => current.map((item) => (item.id === notification.id ? response.data : item)));
      window.dispatchEvent(new Event('venueconnect:notifications-updated'));
    } catch {
      setActionError('Status notifikasi belum dapat diperbarui. Silakan coba lagi.');
    } finally {
      setSavingId(null);
    }
  };

  const unreadCount = items.filter((n) => !n.readAt).length;
  const userRoles = Array.isArray(userProfile?.roles) ? userProfile.roles : [];
  const isOperator = userRoles.some((r) => OPERATOR_ROLES.includes(r));
  const backHref = isOperator ? '/admin' : '/dashboard';
  const backLabel = isOperator ? 'Kembali ke Panel Admin' : 'Ke Pengajuan Saya';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#17191B] hover:text-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>
        {userProfile && (
          <span className="rounded-full border border-[#D9DFD9] bg-[#F4F5F2] px-3 py-1 text-xs font-semibold text-[#3B4042]">
            Akun aktif: <strong className="text-[#17191B]">{userProfile.name || userProfile.email}</strong>
          </span>
        )}
      </div>

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E1E5E1] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#17191B] text-white">
              <Bell size={17} aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">Pemberitahuan</h1>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[#245C4D] px-2.5 py-0.5 text-xs font-bold text-white">
                {unreadCount} Baru
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#626A6C]">
            Notifikasi perubahan status pengajuan, catatan pemeriksaan berkas, dan verifikasi pembayaran.
          </p>
        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
        >
          <RotateCcw size={14} className={loading ? 'animate-spin text-[#245C4D]' : 'text-[#626A6C]'} aria-hidden="true" />
          <span>Muat Ulang</span>
        </button>
      </div>

      {actionError && (
        <div role="alert" className="mb-5 flex items-center gap-2 rounded-[16px] border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-sm text-[#991B1B]">
          <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main Container */}
      <section aria-label="Kotak masuk notifikasi" className="overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white shadow-2xs">
        {loading ? (
          <div role="status" className="flex flex-col items-center justify-center p-12 text-[#626A6C]">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#17191B] border-t-transparent" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium">Memuat notifikasi akun...</p>
          </div>
        ) : error ? (
          <div role="alert" className="p-10 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-[#FEF3C7] text-[#854D0E]">
              <AlertCircle size={24} aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-[#17191B]">
              {error.status === 401 ? 'Sesi Masuk Diperlukan' : 'Notifikasi Belum Dapat Dimuat'}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-[#626A6C]">
              {error.status === 401
                ? 'Masuk ke akun VenueConnect Anda untuk melihat pemberitahuan pengajuan.'
                : 'Periksa koneksi jaringan atau muat ulang halaman beberapa saat lagi.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {error.status === 401 ? (
                <Link
                  href="/masuk"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
                >
                  <LogIn size={16} aria-hidden="true" />
                  <span>Masuk ke Akun</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              )}
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 text-center">
            <div className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-[#F4F5F2] text-[#626A6C]">
              <Inbox size={26} aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-[#17191B]">Belum Ada Pemberitahuan</h2>
            <p className="mt-1 max-w-xs text-sm text-[#626A6C]">
              Pemberitahuan mengenai status pengajuan atau verifikasi berkas Anda akan ditampilkan di sini.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E1E5E1]">
            {items.map((notification) => {
              const isUnread = !notification.readAt;
              return (
                <li
                  key={notification.id}
                  className={`flex flex-col gap-3 p-5 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                    isUnread ? 'bg-[#E8F2EE]/40' : 'bg-white hover:bg-[#F4F5F2]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      {isUnread && (
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#245C4D]" aria-label="Belum dibaca" />
                      )}
                      <h2 className={`text-sm font-bold ${isUnread ? 'text-[#17191B]' : 'text-[#3B4042]'}`}>
                        {notification.title}
                      </h2>
                    </div>
                    <p className="text-sm leading-relaxed text-[#626A6C]">{notification.body}</p>
                    <div className="flex items-center gap-1.5 pt-1 font-mono text-xs text-[#626A6C]">
                      <Clock size={12} aria-hidden="true" />
                      <span>{formatBookingDate(notification.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
                    {notification.resourceType === 'Booking' && notification.resourceId && (
                      <Link
                        href={
                          isOperator
                            ? `/admin/pengajuan/${notification.resourceId}`
                            : `/dashboard/${notification.resourceId}`
                        }
                        className="inline-flex min-h-10 items-center rounded-full border border-[#D9DFD9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                      >
                        Lihat Pengajuan
                      </Link>
                    )}
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notification)}
                        disabled={savingId === notification.id}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-1.5 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
                      >
                        <CheckCheck size={14} aria-hidden="true" />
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
        <nav aria-label="Navigasi halaman notifikasi" className="mt-6 flex items-center justify-center gap-3">
          {page > 1 && (
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              Sebelumnya
            </button>
          )}
          <span className="px-3 text-sm font-medium text-[#626A6C]">
            Halaman {page} dari {meta.totalPages}
          </span>
          {page < meta.totalPages && (
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              Berikutnya
            </button>
          )}
        </nav>
      )}
    </div>
  );
}

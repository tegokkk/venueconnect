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
        if (!response.success || !Array.isArray(response.data)) {
          throw new Error('Respons notifikasi tidak valid.');
        }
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

  const unreadCount = items.filter((n) => !n.readAt).length;
  const userRoles = Array.isArray(userProfile?.roles) ? userProfile.roles : [];
  const isOperator = userRoles.some((r) => OPERATOR_ROLES.includes(r));

  return (
    <div className="space-y-5">
      {/* Compact Header Card */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#245C4D]">
              <Bell size={15} aria-hidden="true" />
            </span>
            <h1 className="text-base font-bold text-[#17191B] sm:text-lg">Pemberitahuan</h1>
            {unreadCount > 0 && (
              <span className="rounded-md bg-[#245C4D] px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadCount} Baru
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#626A6C]">
            Notifikasi perubahan status pengajuan, catatan pemeriksaan berkas, dan verifikasi pembayaran.
          </p>
        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-50"
        >
          <RotateCcw
            size={13}
            className={loading ? 'animate-spin text-[#245C4D]' : 'text-[#626A6C]'}
            aria-hidden="true"
          />
          <span>Muat Ulang</span>
        </button>
      </header>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#991B1B]/25 bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#991B1B]"
        >
          <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main Container */}
      <section
        aria-label="Kotak masuk notifikasi"
        className="overflow-hidden rounded-2xl border border-[#D9DFD9] bg-white shadow-xs"
      >
        {loading ? (
          <div role="status" className="flex flex-col items-center justify-center p-10 text-[#626A6C]">
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-[#17191B] border-t-transparent"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-xs font-medium">Memuat notifikasi akun...</p>
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center">
            <div className="mx-auto mb-2.5 grid h-10 w-10 place-items-center rounded-xl bg-[#FEF3C7] text-[#854D0E]">
              <AlertCircle size={20} aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[#17191B]">
              {error.status === 401 ? 'Sesi Masuk Diperlukan' : 'Notifikasi Belum Dapat Dimuat'}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#626A6C]">
              {error.status === 401
                ? 'Masuk ke akun VenueConnect Anda untuk melihat pemberitahuan pengajuan.'
                : 'Periksa koneksi jaringan atau muat ulang halaman beberapa saat lagi.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {error.status === 401 ? (
                <Link
                  href="/masuk"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <LogIn size={14} aria-hidden="true" />
                  <span>Masuk ke Akun</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              )}
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <div className="mb-2.5 grid h-11 w-11 place-items-center rounded-xl bg-[#F4F5F2] text-[#626A6C]">
              <Inbox size={20} aria-hidden="true" />
            </div>
            <h2 className="text-sm font-bold text-[#17191B]">Belum Ada Pemberitahuan</h2>
            <p className="mt-1 max-w-xs text-xs text-[#626A6C]">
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
                  className={`flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-start sm:justify-between sm:px-5 ${
                    isUnread ? 'bg-[#E8F2EE]/35' : 'bg-white hover:bg-[#F8F9F7]'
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
                        className={`text-xs font-bold sm:text-sm ${
                          isUnread ? 'text-[#17191B]' : 'text-[#3B4042]'
                        }`}
                      >
                        {notification.title}
                      </h2>
                    </div>
                    <p className="text-xs leading-relaxed text-[#626A6C]">{notification.body}</p>
                    <div className="flex items-center gap-1.5 pt-0.5 font-mono text-[11px] text-[#626A6C]">
                      <Clock size={11} aria-hidden="true" />
                      <span>{formatBookingDate(notification.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
                    {notification.resourceType === 'IdentityVerification' && (
                      <Link href="/akun/profil" className="inline-flex min-h-11 items-center font-semibold text-[#245C4D] underline">Buka Profil &amp; Identitas</Link>
                    )}
                    {notification.resourceType === 'Booking' && notification.resourceId && (
                      <Link
                        href={
                          isOperator
                            ? `/admin/pengajuan/${notification.resourceId}`
                            : `/dashboard/${notification.resourceId}`
                        }
                        className="inline-flex h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                      >
                        Lihat Pengajuan
                      </Link>
                    )}
                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notification)}
                        disabled={savingId === notification.id}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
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
        <nav aria-label="Navigasi halaman notifikasi" className="flex items-center justify-center gap-2">
          {page > 1 && (
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              className="inline-flex h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              Sebelumnya
            </button>
          )}
          <span className="px-2 text-xs font-medium text-[#626A6C]">
            Halaman {page} dari {meta.totalPages}
          </span>
          {page < meta.totalPages && (
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              className="inline-flex h-8 items-center rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
            >
              Berikutnya
            </button>
          )}
        </nav>
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';
import useSWR from 'swr';
import { Building2, ArrowRight, RotateCcw, Calendar, LogIn } from 'lucide-react';
import { getMyBookingSummary, getMyBookings } from '@/lib/api-client';
import { formatBookingDate, getBookingNextStepCopy } from '@/lib/booking-display';
import { getApiErrorState } from '@/lib/api-error-state';
import { isDashboardAccessError, useDashboardSession } from '@/hooks/use-dashboard-session';
import StatusBadge from '@/components/status-badge';

export default function MemberBookingsDashboard() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const session = useDashboardSession();
  const { scope } = session;
  const list = useSWR(scope ? ['member-bookings', scope, page, statusFilter] : null, async ([, , currentPage, status]) => {
    const response = await getMyBookings({ page: currentPage, pageSize: 20, status: status || undefined });
    if (!response.success || !Array.isArray(response.data)) throw new Error('Respons pengajuan tidak valid.');
    return response;
  }, { shouldRetryOnError: false });
  const totals = useSWR(scope ? ['member-booking-summary', scope] : null, getMyBookingSummary, {
    shouldRetryOnError: false
  });

  const accessError = [session.error, list.error, totals.error].find(isDashboardAccessError);
  const error = accessError ?? session.error ?? list.error;
  const loading = !error && (session.isPending || list.isLoading);
  const refreshing = session.isPending || list.isValidating || totals.isValidating;
  const bookings = list.data?.data ?? [];
  const meta = accessError ? null : list.data?.meta;
  const summary = accessError ? null : totals.data?.data;

  const reload = () => {
    if (scope) {
      void list.mutate();
      void totals.mutate();
    } else {
      void session.refetch();
    }
  };

  const errorState = error ? getApiErrorState(error, 'daftar pengajuan') : null;

  return (
    <div className="mx-auto max-w-7xl animate-fade-in">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">Portal Pemohon</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">
            Pengajuan Saya
          </h1>
          <p className="mt-1 text-sm text-[#626A6C]">
            Pantau status permohonan, alasan keputusan, dan tindak lanjut berkas atau pembayaran pada akun Anda.
          </p>
        </div>
        <Link
          href="/gedung"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2F3336]"
        >
          <Building2 size={16} aria-hidden="true" />
          <span>Ajukan Penggunaan Gedung</span>
        </Link>
      </header>

      {summary && (
        <section aria-label="Ringkasan status pengajuan" className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Total Pengajuan', summary.total, 'border-[#E1E5E1]'],
            ['Menunggu / Diproses', summary.pending, 'border-[#854D0E]/30'],
            ['Disetujui', summary.confirmed, 'border-[#166534]/30'],
            ['Selesai', summary.completed, 'border-[#374151]/25']
          ].map(([label, value, borderClass]) => (
            <article
              key={label}
              className={`rounded-[18px] border ${borderClass} bg-white p-5 shadow-2xs`}
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">{label}</h2>
              <p className="mt-2 text-3xl font-extrabold text-[#17191B]">{value}</p>
            </article>
          ))}
        </section>
      )}

      <section className="overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E5E1] bg-[#F4F5F2] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#17191B]">Daftar Pengajuan</h2>
            {meta && <p className="mt-0.5 text-xs text-[#626A6C]">Total {meta.total} pengajuan tercatat</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="booking-status-filter" className="sr-only">
              Filter status pengajuan
            </label>
            <select
              id="booking-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value);
              }}
              className="min-h-11 rounded-full border border-[#E1E5E1] bg-white px-4 text-sm text-[#17191B]"
            >
              <option value="">Semua status</option>
              <option value="DRAFT,SUBMITTED,UNDER_REVIEW,REVISION_REQUESTED,AWAITING_APPROVAL,AWAITING_PAYMENT">
                Draf / sedang diproses
              </option>
              <option value="REVISION_REQUESTED,AWAITING_PAYMENT">
                Perlu tindakan saya
              </option>
              <option value="CONFIRMED">Disetujui</option>
              <option value="COMPLETED">Selesai</option>
              <option value="REJECTED">Ditolak</option>
              <option value="CANCELLED,EXPIRED">Dibatalkan / kedaluwarsa</option>
            </select>
            <button
              type="button"
              onClick={reload}
              disabled={refreshing}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#E8F2EE] disabled:opacity-50"
            >
              <RotateCcw size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>

        {loading ? (
          <p role="status" className="p-8 text-center text-sm text-[#626A6C]">
            Memuat daftar pengajuan…
          </p>
        ) : error ? (
          <div role="alert" className="p-8 text-center">
            <p className="mb-2 text-base font-bold text-[#17191B]">{errorState.title}</p>
            <p className="mx-auto mb-5 max-w-md text-sm text-[#626A6C]">{errorState.message}</p>
            {error.requestId && <p className="mb-4 font-mono text-xs text-[#626A6C]">Referensi: {error.requestId}</p>}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {error.status === 401 && (
                <Link
                  href="/masuk"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
                >
                  <LogIn size={16} aria-hidden="true" />
                  <span>Masuk ke Akun Pemohon</span>
                </Link>
              )}
              {errorState.canRetry && (
                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              )}
            </div>
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="mb-2 text-base font-bold text-[#17191B]">Belum ada pengajuan pada kategori ini</p>
            <p className="mb-5 text-sm text-[#626A6C]">
              Pilih gedung pada katalog fasilitas untuk memeriksa jadwal dan membuat pengajuan baru.
            </p>
            <Link
              href="/gedung"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
            >
              <span>Buka Katalog Gedung</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< 768px) — Zero horizontal table scroll */}
            <ul className="divide-y divide-[#E1E5E1] md:hidden">
              {bookings.map((booking) => {
                const nextStep = getBookingNextStepCopy(booking.status);
                return (
                  <li key={booking.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-[#626A6C]">
                          {booking.publicReference}
                        </span>
                        <h3 className="mt-0.5 text-base font-bold text-[#17191B]">
                          {booking.eventName}
                        </h3>
                      </div>
                      <StatusBadge status={booking.status} />
                    </div>

                    <div className="space-y-1 text-xs text-[#626A6C]">
                      <p className="flex items-center gap-1.5 font-medium text-[#17191B]">
                        <Building2 size={14} className="text-[#245C4D]" aria-hidden="true" />
                        <span>{booking.building?.name ?? 'Gedung tidak tersedia'}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar size={14} className="text-[#245C4D]" aria-hidden="true" />
                        <span>Mulai: {formatBookingDate(booking.startsAt)}</span>
                      </p>
                    </div>

                    <p className="rounded-[12px] bg-[#F4F5F2] px-3 py-2 text-xs text-[#626A6C]">
                      <strong className="text-[#17191B]">{nextStep.title}</strong>
                    </p>

                    <div className="pt-1">
                      <Link
                        href={`/dashboard/${booking.id}`}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
                      >
                        <span>Lihat Detail &amp; Tindak Lanjut</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E1E5E1] bg-white text-xs font-bold uppercase tracking-wider text-[#626A6C]">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">Referensi</th>
                    <th scope="col" className="px-5 py-3.5">Kegiatan &amp; Tindak Lanjut</th>
                    <th scope="col" className="px-5 py-3.5">Gedung</th>
                    <th scope="col" className="px-5 py-3.5">Waktu Mulai (WIB)</th>
                    <th scope="col" className="px-5 py-3.5">Status</th>
                    <th scope="col" className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5E1]">
                  {bookings.map((booking) => {
                    const nextStep = getBookingNextStepCopy(booking.status);
                    return (
                      <tr key={booking.id} className="hover:bg-[#F4F5F2]">
                        <td className="px-5 py-4 font-mono text-xs font-semibold text-[#17191B]">
                          {booking.publicReference}
                          <span className="mt-1 block font-sans text-[11px] font-normal text-[#626A6C]">
                            Dibuat {formatBookingDate(booking.createdAt)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-bold text-[#17191B]">{booking.eventName}</p>
                          <p className="mt-0.5 text-xs text-[#626A6C]">{nextStep.title}</p>
                        </td>
                        <td className="px-5 py-4 font-medium text-[#17191B]">
                          {booking.building?.name ?? 'Gedung tidak tersedia'}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-[#17191B]">
                          {formatBookingDate(booking.startsAt)}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={booking.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/dashboard/${booking.id}`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-xs font-semibold text-[#17191B] hover:border-[#17191B] hover:bg-[#F4F5F2]"
                          >
                            <span>Detail</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {meta?.totalPages > 1 && (
              <nav aria-label="Halaman pengajuan" className="flex items-center justify-center gap-4 border-t border-[#E1E5E1] p-4">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page <= 1}
                  className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <span className="text-sm font-medium text-[#626A6C]">
                  Halaman {page} dari {meta.totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(Math.min(meta.totalPages, page + 1))}
                  disabled={page >= meta.totalPages}
                  className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-4 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}

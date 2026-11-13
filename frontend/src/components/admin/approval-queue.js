'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { RotateCcw, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useDashboardSession } from '@/hooks/use-dashboard-session';
import { getMyPendingApprovals } from '@/lib/api-client';
import { formatBookingDate } from '@/lib/booking-display';
import { getApiErrorState } from '@/lib/api-error-state';

export default function ApprovalQueue() {
  const { scope } = useDashboardSession();
  const [page, setPage] = useState(1);
  const { data, error, isLoading, mutate } = useSWR(scope ? ['approval-queue', scope, page] : null,
    () => getMyPendingApprovals({ page, pageSize: 20 }), { shouldRetryOnError: false });
  const items = data?.data || [];
  const errorState = error ? getApiErrorState(error, 'antrean persetujuan') : null;

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9DFD9] bg-white p-4 shadow-xs sm:px-5 sm:py-3.5">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-bold text-[#17191B]">Antrean Persetujuan</h1>
          {data?.meta && (
            <span className="inline-flex h-5 items-center rounded-md border border-[#D9DFD9] bg-[#F4F5F2] px-2 text-[11px] font-bold text-[#17191B]">
              {data.meta.total} permohonan
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => mutate()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <RotateCcw size={12} />
            <span>Muat Ulang</span>
          </button>
          <Link
            href="/admin/jadwal"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9DFD9] bg-white px-3 text-xs font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <span>Jadwal Gedung</span>
            <ArrowUpRight size={12} />
          </Link>
        </div>
      </section>

      {/* Main Table & List Section */}
      <section aria-label="Permohonan menunggu keputusan" className="overflow-hidden rounded-2xl border border-[#D9DFD9] bg-white shadow-xs">
        {!scope || isLoading ? (
          <div className="space-y-2 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F4F5F2]" />
            ))}
          </div>
        ) : errorState ? (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold text-[#B42318]">{errorState.message}</p>
            <button
              type="button"
              onClick={() => mutate()}
              className="mt-3 inline-flex h-8 items-center rounded-lg bg-[#17191B] px-3.5 text-xs font-semibold text-white"
            >
              Coba Lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 size={24} className="mx-auto text-[#245C4D]" />
            <p className="mt-2 text-sm font-bold text-[#17191B]">Tidak ada permohonan menunggu keputusan</p>
            <p className="mt-1 text-xs text-[#626A6C]">
              Semua permohonan pada penugasan gedung Anda telah selesai diproses.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< 768px) */}
            <ul className="divide-y divide-[#E1E5E1] md:hidden">
              {items.map(({ id, booking }) => (
                <li key={id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="font-mono text-xs font-bold text-[#17191B]">
                          {booking.publicReference}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            booking.bookingType === 'RENTAL'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {booking.bookingType === 'RENTAL' ? 'Sewa' : 'Pinjam'}
                        </span>
                      </div>
                      <h2 className="mt-0.5 text-sm font-bold text-[#17191B]">{booking.eventName}</h2>
                    </div>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200 whitespace-nowrap">
                      Menunggu Keputusan
                    </span>
                  </div>

                  <div className="text-xs text-[#626A6C] space-y-0.5">
                    <p className="font-semibold text-[#17191B]">{booking.building?.name || '-'}</p>
                    <p>{formatBookingDate(booking.startsAt)} s/d {formatBookingDate(booking.endsAt)}</p>
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/admin/pengajuan/${booking.id}`}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#17191B] px-4 text-xs font-semibold text-white hover:bg-[#245C4D]"
                    >
                      <span>Periksa &amp; Beri Keputusan</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[800px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E1E5E1] bg-[#F8F9F7] text-[11px] font-bold uppercase tracking-wider text-[#626A6C]">
                    <th className="py-2.5 pl-5 pr-3 w-[220px] whitespace-nowrap">Referensi &amp; Jenis</th>
                    <th className="px-3 py-2.5 min-w-[200px]">Nama Kegiatan</th>
                    <th className="px-3 py-2.5 w-[180px] whitespace-nowrap">Gedung</th>
                    <th className="px-3 py-2.5 w-[200px] whitespace-nowrap">Jadwal Penggunaan (WIB)</th>
                    <th className="py-2.5 pl-3 pr-5 text-right w-[150px] whitespace-nowrap">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5E1]">
                  {items.map(({ id, booking }) => (
                    <tr key={id} className="transition-colors hover:bg-[#F4F5F2]/50">
                      <td className="py-3 pl-5 pr-3 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#17191B]">
                            {booking.publicReference}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              booking.bookingType === 'RENTAL'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {booking.bookingType === 'RENTAL' ? 'Sewa' : 'Pinjam'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <p className="font-bold text-xs text-[#17191B]">{booking.eventName}</p>
                      </td>
                      <td className="px-3 py-3 align-top whitespace-nowrap font-semibold text-[#17191B]">
                        {booking.building?.name || '-'}
                      </td>
                      <td className="px-3 py-3 align-top whitespace-nowrap text-[#505759]">
                        <p className="font-medium text-[#17191B]">{formatBookingDate(booking.startsAt)}</p>
                        <p className="text-[11px] text-[#626A6C]">s/d {formatBookingDate(booking.endsAt)}</p>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right align-top whitespace-nowrap">
                        <Link
                          href={`/admin/pengajuan/${booking.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#17191B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
                        >
                          <span>Keputusan</span>
                          <ArrowUpRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {data?.meta && data.meta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#E1E5E1] px-5 py-2.5 text-xs text-[#626A6C]">
                <span>
                  Halaman <strong>{page}</strong> dari <strong>{data.meta.totalPages}</strong> ({data.meta.total} permohonan)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-[#D9DFD9] bg-white px-2.5 py-1 font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.meta.totalPages}
                    onClick={() => setPage((p) => Math.min(data.meta.totalPages, p + 1))}
                    className="rounded-lg border border-[#D9DFD9] bg-white px-2.5 py-1 font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

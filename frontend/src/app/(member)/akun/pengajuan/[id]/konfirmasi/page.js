import Link from 'next/link';
import { headers } from 'next/headers';
import { CircleCheck, Info, ArrowRight } from 'lucide-react';
import { getBookingDetail } from '@/lib/api-client';
import { formatBookingDate, getBookingNextStepCopy } from '@/lib/booking-display';
import StatusBadge from '@/components/status-badge';

export const instant = false;

export default async function BookingConfirmation({ params }) {
  const { id } = await params;
  let booking = null;
  let loadError = false;
  try {
    const requestHeaders = await headers();
    const response = await getBookingDetail(id, {
      headers: { cookie: requestHeaders.get('cookie') || '' }
    });
    booking = response.data ?? null;
  } catch {
    loadError = true;
  }

  const nextStep = booking ? getBookingNextStepCopy(booking.status) : null;

  return (
    <div className="mx-auto max-w-3xl py-6">
      <section className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 shadow-2xs sm:p-9">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-[#17191B] text-white">
          {booking ? <CircleCheck size={24} aria-hidden="true" /> : <Info size={24} aria-hidden="true" />}
        </span>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#17191B]">
          {booking ? 'Pengajuan Tercatat di Sistem' : 'Status Pengajuan Belum Dapat Dipastikan'}
        </h1>

        {loadError ? (
          <p role="alert" className="mt-2 text-sm leading-relaxed text-[#626A6C]">
            Sistem belum dapat memuat rincian pengajuan ini secara langsung. Buka halaman <strong>Pengajuan Saya</strong> untuk memeriksa status terbaru.
          </p>
        ) : booking ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
              Simpan nomor referensi berikut untuk memantau perkembangan verifikasi berkas dan persetujuan ruang.
            </p>

            <dl className="mt-6 grid gap-4 rounded-[18px] border border-[#E1E5E1] bg-[#F4F5F2] p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Nomor Referensi</dt>
                <dd className="mt-1 font-mono text-sm font-bold tracking-tight text-[#245C4D] whitespace-nowrap">{booking.publicReference}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Status Saat Ini</dt>
                <dd className="mt-1">
                  <StatusBadge status={booking.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Nama Kegiatan</dt>
                <dd className="mt-1 text-sm font-semibold text-[#17191B]">{booking.eventName}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Gedung</dt>
                <dd className="mt-1 text-sm font-semibold text-[#17191B]">{booking.building?.name ?? 'Tidak tersedia'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Jadwal Mulai – Selesai (WIB)</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#17191B]">
                  {formatBookingDate(booking.startsAt)} – {formatBookingDate(booking.endsAt)}
                </dd>
              </div>
            </dl>

            {nextStep && (
              <div className="mt-5 rounded-[16px] border border-[#E1E5E1] bg-[#F4F5F2] p-4 text-sm text-[#17191B]">
                <p className="font-bold">{nextStep.title}</p>
                <p className="mt-1 leading-relaxed text-[#626A6C]">{nextStep.description}</p>
              </div>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-[#626A6C]">
            Belum ada data pengajuan yang dapat ditampilkan untuk nomor referensi ini.
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {booking && (
            <Link
              href={`/dashboard/${encodeURIComponent(id)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
            >
              <span>Buka Detail Pengajuan</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          )}
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            Semua Pengajuan Saya
          </Link>
        </div>
      </section>
    </div>
  );
}

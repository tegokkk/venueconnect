import Link from 'next/link';
import { CalendarDays, Building2 } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getBuilding } from '@/lib/api-client';

export const instant = false;

export default async function NewBookingRoute({ searchParams }) {
  const params = await searchParams;
  const buildingId = typeof params.buildingId === 'string' ? params.buildingId : '';
  let buildingSlug = '';
  if (buildingId) {
    try {
      const building = await getBuilding(buildingId);
      buildingSlug = building?.slug ?? '';
    } catch {
      // Show the selection state when an ID is stale or the API is unavailable.
    }
  }
  const query = new URLSearchParams();
  if (params.purpose) query.set('purpose', params.purpose);
  if (params.date) query.set('date', params.date);
  const queryString = query.toString() ? `?${query.toString()}` : '';
  if (buildingSlug) redirect(`/pinjam/${encodeURIComponent(buildingSlug)}${queryString}`);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <section className="rounded-[24px] border border-[#E1E5E1] bg-white p-7 text-center shadow-2xs sm:p-10">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#17191B] text-white">
          <Building2 size={26} aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#17191B]">Pilih Gedung untuk Memulai Pengajuan</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#626A6C]">
          Formulir pengajuan dibuka melalui halaman detail gedung agar kapasitas, fasilitas, jadwal ketersediaan, dan ketentuan tarif sesuai dengan ruang yang Anda pilih.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/gedung"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
          >
            <Building2 size={16} aria-hidden="true" />
            <span>Buka Katalog Gedung</span>
          </Link>
          <Link
            href="/jadwal"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <CalendarDays size={16} className="text-[#245C4D]" aria-hidden="true" />
            <span>Periksa Kalender Jadwal</span>
          </Link>
        </div>
      </section>
    </div>
  );
}

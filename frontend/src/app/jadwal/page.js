import Link from 'next/link';
import { Building2, MapPin, Users, ArrowRight, Calendar } from 'lucide-react';

import AvailabilityCalendar from './availability-calendar';
import { getBuildings } from '@/lib/api-client';
import BuildingPhoto from '@/components/building-photo';
import { Button } from '@/components/ui/button';

export const instant = false;

export const metadata = {
  title: 'Kalender Jadwal Gedung | VenueConnect Polinela',
  description: 'Lihat ketersediaan waktu pemakaian dan blokir gedung tanpa menampilkan identitas pemohon.',
};

export default async function JadwalPage({ searchParams }) {
  const params = await searchParams;
  let buildings = [];
  let loadError = false;

  try {
    const response = await getBuildings({ pageSize: 100 });
    buildings = response.data ?? [];
  } catch {
    loadError = true;
  }

  const requestedBuildingId = typeof params.gedung === 'string' ? params.gedung : '';
  const purpose = params.purpose === 'rental' ? 'rental' : 'loan';
  const selectedBuilding = buildings.find((building) => building.id === requestedBuildingId) ?? buildings[0];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Editorial Header section */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-3.5 py-1 text-xs font-semibold text-[#17191B]">
            <Calendar size={13} className="text-[#245C4D]" aria-hidden="true" />
            <span>Kalender Ketersediaan Waktu (WIB)</span>
          </span>
          <h1 className="mt-3 text-[28px] font-bold tracking-[-0.03em] text-[#17191B] sm:text-[40px] leading-[1.1]">
            Kalender Jadwal Fasilitas
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#626A6C] sm:text-base">
            Periksa slot waktu yang masih kosong sebelum mengajukan peminjaman atau penyewaan. Identitas pemohon dan nama acara internal tidak ditampilkan demi menjaga privasi.
          </p>
        </div>
      </div>

      {loadError ? (
        <div role="alert" className="rounded-[20px] border border-[#854D0E]/30 bg-[#FEF3C7] p-5 text-sm text-[#854D0E]">
          Daftar gedung belum dapat dimuat. Periksa koneksi layanan, lalu muat ulang halaman.
        </div>
      ) : buildings.length === 0 ? (
        <div className="rounded-[20px] border border-[#E1E5E1] bg-white p-6 text-sm text-[#626A6C]">
          Belum ada gedung aktif yang dapat ditampilkan pada kalender.
        </div>
      ) : (
        <>
          {/* Building Selection Bar */}
          <form
            action="/jadwal"
            method="get"
            className="mb-6 flex flex-col gap-3 rounded-[22px] border border-[#E1E5E1] bg-white p-4 sm:flex-row sm:items-end sm:p-5"
          >
            <input type="hidden" name="purpose" value={purpose} />
            <label htmlFor="building-select" className="flex-1 text-xs font-semibold text-[#17191B] sm:max-w-md">
              Pilih fasilitas gedung
              <select
                id="building-select"
                name="gedung"
                defaultValue={selectedBuilding.id}
                className="mt-1.5 block min-h-11 w-full rounded-full border border-[#E1E5E1] bg-white px-4 py-2 text-sm font-medium text-[#17191B]"
              >
                {buildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="ink" className="min-h-11 w-full sm:w-auto">
              Tampilkan Jadwal
            </Button>
            <Link
              href={`/gedung?purpose=${purpose}`}
              className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center px-3 text-sm font-semibold text-[#17191B] hover:text-[#245C4D] hover:underline"
            >
              Kembali ke katalog gedung
            </Link>
          </form>

          {/* Selected Building Summary Card */}
          <div className="mb-6 overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white p-3 sm:p-4">
            <div className="flex flex-col gap-5 md:flex-row md:items-center">
              <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-[16px] md:w-72 lg:w-80">
                <BuildingPhoto
                  slug={selectedBuilding.slug}
                  name={selectedBuilding.name}
                  priority
                  sizes="(max-width: 768px) 100vw, 320px"
                  className="h-full w-full"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between px-2 py-1">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F2EE] px-3 py-1 text-xs font-semibold text-[#173B32]">
                      <Building2 size={13} aria-hidden="true" />
                      {purpose === 'rental' ? 'Skema Penyewaan Umum' : 'Skema Peminjaman Civitas'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F2] px-3 py-1 text-xs font-medium text-[#3B4042]">
                      <Users size={13} aria-hidden="true" />
                      {selectedBuilding.capacity != null
                        ? `Kapasitas ${selectedBuilding.capacity.toLocaleString('id-ID')} orang`
                        : 'Kapasitas menunggu ketetapan'}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#17191B]">{selectedBuilding.name}</h2>
                  <div className="mt-1 flex items-center gap-1.5 text-sm text-[#626A6C]">
                    <MapPin size={15} className="shrink-0 text-[#245C4D]" aria-hidden="true" />
                    <span>{selectedBuilding.location || 'Kampus Politeknik Negeri Lampung'}</span>
                  </div>
                  {selectedBuilding.description && (
                    <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#3B4042]">
                      {selectedBuilding.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E1E5E1] pt-4">
                  <Button asChild variant="ink" className="min-h-11 w-full sm:w-auto gap-2">
                    <Link href={`/dashboard/ajukan?gedung=${selectedBuilding.slug}&purpose=${purpose}`}>
                      <span>Ajukan di Dashboard</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto">
                    <Link href={`/gedung/${selectedBuilding.slug}?purpose=${purpose}`}>
                      Rincian Gedung &amp; Syarat
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Combined Calendar Component */}
          <AvailabilityCalendar
            key={selectedBuilding.id}
            buildingId={selectedBuilding.id}
            buildingSlug={selectedBuilding.slug}
            buildingName={selectedBuilding.name}
            purpose={purpose}
          />
        </>
      )}
    </div>
  );
}

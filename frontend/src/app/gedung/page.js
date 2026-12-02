import Link from 'next/link';
import {
  Building2,
  MapPin,
  Users,
  Search,
  SlidersHorizontal,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Sparkles,
  Info
} from 'lucide-react';
import { getBuildings, getFacilities, getAvailability } from '@/lib/api-client';
import { formatCurrencyAmount } from '@/lib/currency-format';
import BuildingPhoto from '@/components/building-photo';

export const instant = false;

export const metadata = {
  title: 'Katalog Gedung & Fasilitas | VenueConnect Polinela',
  description: 'Jelajahi gedung untuk peminjaman kegiatan internal civitas akademika dan ruang untuk penyewaan luar kampus.',
};

function formatRate(rate) {
  const price = formatCurrencyAmount(rate.amount, rate.currency);
  const unit = { hour: 'jam', day: 'hari', event: 'acara' }[rate.unit] ?? rate.unit;
  return price ? `${price} / ${unit}` : null;
}

function pageHref(filters, page) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else if (value) query.set(key, value);
  });
  if (page > 1) query.set('page', String(page));
  return `/gedung${query.size ? `?${query}` : ''}`;
}

export default async function BuildingCatalog({ searchParams }) {
  const params = await searchParams;
  const filters = {
    purpose: params.purpose === 'rental' ? 'rental' : 'loan',
    q: typeof params.q === 'string' ? params.q.trim() : '',
    facility: typeof params.facility === 'string' ? params.facility.trim() : '',
    minCapacity: typeof params.minCapacity === 'string' ? params.minCapacity : '',
    tanggal: typeof params.tanggal === 'string' ? params.tanggal : '',
    facilityIds: (Array.isArray(params.facilityIds)
      ? params.facilityIds
      : typeof params.facilityIds === 'string'
      ? params.facilityIds.split(',')
      : []
    ).filter(Boolean),
  };
  const pageNumber = Number(params.page || 1);
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;

  let data;
  let facilities = [];
  let facilityError = false;
  let error = false;

  const [buildingsResult, facilitiesResult] = await Promise.allSettled([
    getBuildings({ ...filters, page, pageSize: 12 }),
    getFacilities({ page: 1, pageSize: 100 }),
  ]);

  try {
    if (buildingsResult.status !== 'fulfilled') throw buildingsResult.reason;
    const response = buildingsResult.value;
    if (!response.success || !Array.isArray(response.data)) throw new Error('Invalid catalog response');

    let filteredBuildings = response.data;
    if (filters.tanggal) {
      const selectedDate = new Date(`${filters.tanggal}T00:00:00+07:00`);
      const nextDate = new Date(`${filters.tanggal}T23:59:59.999+07:00`);
      if (!Number.isNaN(selectedDate.getTime()) && !Number.isNaN(nextDate.getTime())) {
        const availabilityResults = await Promise.allSettled(
          response.data.map((building) =>
            getAvailability({
              buildingId: building.id,
              startDate: selectedDate.toISOString(),
              endDate: nextDate.toISOString()
            })
          )
        );

        filteredBuildings = response.data.filter((building, index) => {
          const item = availabilityResults[index];
          if (item.status !== 'fulfilled' || !item.value.success) {
            return true;
          }
          const unavailable = item.value.data?.unavailableSlots ?? [];
          return unavailable.length === 0;
        });
      }
    }

    data = { ...response, data: filteredBuildings };
  } catch {
    error = true;
  }

  if (facilitiesResult.status === 'fulfilled' && facilitiesResult.value.success && Array.isArray(facilitiesResult.value.data)) {
    facilities = facilitiesResult.value.data;
  } else {
    facilityError = true;
  }

  const activeFiltersCount =
    (filters.q ? 1 : 0) +
    (filters.facility ? 1 : 0) +
    (filters.minCapacity ? 1 : 0) +
    (filters.tanggal ? 1 : 0) +
    filters.facilityIds.length;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Editorial Header Section */}
      <header className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-3.5 py-1 text-xs font-semibold text-[#17191B]">
            <Building2 size={14} className="text-[#245C4D]" aria-hidden="true" />
            <span>Katalog Sarana &amp; Prasarana Polinela</span>
          </span>

          <h1 className="mt-3 text-[28px] font-bold tracking-[-0.03em] text-[#17191B] sm:text-[40px] leading-[1.1]">
            {filters.purpose === 'loan' ? 'Katalog Gedung Peminjaman Internal' : 'Katalog Gedung Penyewaan Umum'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#626A6C] sm:text-base">
            {filters.purpose === 'loan'
              ? 'Disediakan bagi mahasiswa, dosen, jurusan, dan unit kerja internal Polinela. Pilih gedung untuk memeriksa jadwal WIB dan persyaratan berkas.'
              : 'Daftar fasilitas kampus yang membuka pengajuan sewa bagi masyarakat umum dan instansi eksternal sesuai ketersediaan ruang.'}
          </p>
        </div>

        {/* Pill Switcher for Loan vs Rental */}
        <nav
          aria-label="Pilih skema penggunaan gedung"
          className="inline-flex flex-wrap items-center gap-1.5 self-start rounded-full border border-[#E1E5E1] bg-[#F4F5F2] p-1.5 lg:self-auto"
        >
          <Link
            href={`/gedung?purpose=loan${filters.q ? `&q=${encodeURIComponent(filters.q)}` : ''}${filters.tanggal ? `&tanggal=${encodeURIComponent(filters.tanggal)}` : ''}${filters.minCapacity ? `&minCapacity=${encodeURIComponent(filters.minCapacity)}` : ''}`}
            aria-current={filters.purpose === 'loan' ? 'page' : undefined}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              filters.purpose === 'loan'
                ? 'bg-[#17191B] text-white shadow-2xs'
                : 'text-[#3B4042] hover:text-[#17191B]'
            }`}
          >
            <Building2 size={15} aria-hidden="true" />
            <span>Peminjaman Civitas</span>
          </Link>
          <Link
            href={`/gedung?purpose=rental${filters.q ? `&q=${encodeURIComponent(filters.q)}` : ''}${filters.tanggal ? `&tanggal=${encodeURIComponent(filters.tanggal)}` : ''}${filters.minCapacity ? `&minCapacity=${encodeURIComponent(filters.minCapacity)}` : ''}`}
            aria-current={filters.purpose === 'rental' ? 'page' : undefined}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              filters.purpose === 'rental'
                ? 'bg-[#17191B] text-white shadow-2xs'
                : 'text-[#3B4042] hover:text-[#17191B]'
            }`}
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>Penyewaan Umum</span>
          </Link>
        </nav>
      </header>

      {/* Filter Panel */}
      <form
        action="/gedung"
        method="get"
        className="mb-10 rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-6"
      >
        <input type="hidden" name="purpose" value={filters.purpose} />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={17} className="text-[#17191B]" aria-hidden="true" />
            <span className="text-sm font-bold text-[#17191B]">Saring Katalog Gedung</span>
            {activeFiltersCount > 0 && (
              <span className="rounded-full bg-[#E8F2EE] px-2.5 py-0.5 text-xs font-semibold text-[#173B32]">
                {activeFiltersCount} filter aktif
              </span>
            )}
          </div>
          {activeFiltersCount > 0 && (
            <Link
              href={`/gedung?purpose=${filters.purpose}`}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[#991B1B] hover:underline"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Hapus semua filter</span>
            </Link>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Query input */}
          <div className="space-y-1.5">
            <label htmlFor="q" className="block text-xs font-semibold text-[#17191B]">
              Nama Gedung atau Lokasi
            </label>
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]"
                aria-hidden="true"
              />
              <input
                id="q"
                name="q"
                defaultValue={filters.q}
                maxLength={100}
                placeholder="Contoh: GSG, Sakura, CB..."
                className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-white py-2.5 pl-10 pr-4 text-sm text-[#17191B] placeholder:text-[#626A6C]"
              />
            </div>
          </div>

          {/* Date Input */}
          <div className="space-y-1.5">
            <label htmlFor="tanggal" className="block text-xs font-semibold text-[#17191B]">
              Tanggal Rencana (WIB)
            </label>
            <div className="relative">
              <Calendar
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]"
                aria-hidden="true"
              />
              <input
                id="tanggal"
                name="tanggal"
                type="date"
                defaultValue={filters.tanggal}
                className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-white py-2.5 pl-10 pr-4 text-sm text-[#17191B]"
              />
            </div>
          </div>

          {/* Quick Facility Keyword */}
          <div className="space-y-1.5">
            <label htmlFor="facility" className="block text-xs font-semibold text-[#17191B]">
              Kata Kunci Fasilitas
            </label>
            <input
              id="facility"
              name="facility"
              defaultValue={filters.facility}
              maxLength={100}
              placeholder="Contoh: AC, proyektor, panggung..."
              className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-white px-4 py-2.5 text-sm text-[#17191B] placeholder:text-[#626A6C]"
            />
          </div>

          {/* Capacity Input */}
          <div className="space-y-1.5">
            <label htmlFor="minCapacity" className="block text-xs font-semibold text-[#17191B]">
              Kapasitas Minimum (Orang)
            </label>
            <div className="relative">
              <Users
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]"
                aria-hidden="true"
              />
              <input
                id="minCapacity"
                name="minCapacity"
                type="number"
                min="1"
                step="1"
                defaultValue={filters.minCapacity}
                placeholder="Misal: 100"
                className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-white py-2.5 pl-10 pr-4 text-sm text-[#17191B] placeholder:text-[#626A6C]"
              />
            </div>
          </div>
        </div>

        {/* Facility Checkbox Tag Chips */}
        <fieldset className="mt-5 border-t border-[#E1E5E1] pt-4">
          <legend className="mb-2.5 block text-xs font-semibold text-[#17191B]">
            Filter Berdasarkan Inventaris Fasilitas
          </legend>
          {facilities.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {facilities.map((fac) => {
                const checked = filters.facilityIds.includes(fac.id);
                return (
                  <label key={fac.id} className="relative cursor-pointer select-none">
                    <input
                      type="checkbox"
                      name="facilityIds"
                      value={fac.id}
                      defaultChecked={checked}
                      className="peer sr-only"
                    />
                    <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-3.5 py-1.5 text-xs font-semibold text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#245C4D] peer-checked:border-[#17191B] peer-checked:bg-[#17191B] peer-checked:text-white">
                      <CheckCircle2 size={13} className={checked ? 'inline' : 'hidden peer-checked:inline'} aria-hidden="true" />
                      <span>{fac.name}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#626A6C]">
              {facilityError ? 'Daftar item fasilitas belum dapat dimuat.' : 'Belum ada item fasilitas terdaftar.'}
            </p>
          )}
        </fieldset>

        {/* Buttons */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E1E5E1] pt-4">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#245C4D]"
          >
            <Search size={16} aria-hidden="true" />
            <span>Terapkan Filter</span>
          </button>
          <Link
            href={`/gedung?purpose=${filters.purpose}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:border-[#17191B] hover:bg-[#F4F5F2]"
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Reset</span>
          </Link>
        </div>
      </form>

      {/* Catalog Results Grid */}
      {error ? (
        <section
          role="alert"
          className="rounded-[20px] border border-[#854D0E]/30 bg-[#FEF3C7] p-8 text-center text-[#854D0E]"
        >
          <Info size={32} className="mx-auto mb-3 text-[#854D0E]" aria-hidden="true" />
          <h2 className="text-lg font-bold">Katalog belum dapat dimuat</h2>
          <p className="mt-1 text-sm">
            Terjadi kendala saat menghubungi layanan data gedung. Silakan coba muat ulang halaman.
          </p>
          <Link
            href={pageHref(filters, page)}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#854D0E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#713f12]"
          >
            Coba lagi
          </Link>
        </section>
      ) : data?.data?.length === 0 ? (
        <section className="rounded-[20px] border border-[#E1E5E1] bg-[#F4F5F2]/50 p-12 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white text-[#17191B] ring-1 ring-[#E1E5E1]">
            <Search size={24} aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-[#17191B]">Tidak ada gedung yang memenuhi filter</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#626A6C]">
            Coba kurangi syarat fasilitas, ubah tanggal rencana, atau hapus kata kunci pencarian.
          </p>
          <Link
            href={`/gedung?purpose=${filters.purpose}`}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#245C4D]"
          >
            Tampilkan Semua Gedung
          </Link>
        </section>
      ) : (
        <>
          <div className="mb-5 flex items-center justify-between">
            <p className="text-sm font-medium text-[#626A6C]">
              Menampilkan <span className="font-bold text-[#17191B]">{data?.data?.length ?? 0}</span> dari{' '}
              <span className="font-bold text-[#17191B]">{data?.meta?.total ?? data?.data?.length ?? 0}</span> gedung
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data?.data?.map((building) => {
              const externalRate =
                filters.purpose === 'rental'
                  ? building.rates?.find((item) => item.audienceType === 'EXTERNAL' && item.isBookable) ??
                    building.rates?.find((item) => item.audienceType === 'EXTERNAL')
                  : null;
              const rate = externalRate ? formatRate(externalRate) : null;

              return (
                <article
                  key={building.id}
                  className="card-hover-lift group relative flex flex-col overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white p-3"
                >
                  {/* Photo Container */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px]">
                    <BuildingPhoto
                      slug={building.slug}
                      name={building.name}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#17191B] shadow-2xs backdrop-blur-xs">
                      {filters.purpose === 'loan' ? 'Peminjaman Civitas' : 'Penyewaan Umum'}
                    </span>
                  </div>

                  {/* Body Content */}
                  <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold tracking-tight text-[#17191B] transition-colors group-hover:text-[#245C4D]">
                        <Link href={`/gedung/${building.slug}?purpose=${filters.purpose}`}>
                          {building.name}
                        </Link>
                      </h2>
                      {filters.purpose === 'rental' && rate && (
                        <span className="shrink-0 rounded-full bg-[#E8F2EE] px-2.5 py-1 text-xs font-bold text-[#173B32]">
                          {rate}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#626A6C]">
                      <MapPin size={14} className="shrink-0 text-[#626A6C]" aria-hidden="true" />
                      <span className="truncate">{building.location || 'Kampus Utama Polinela'}</span>
                    </p>

                    {building.description && (
                      <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#3B4042]">
                        {building.description}
                      </p>
                    )}

                    {/* Compact Chips: Capacity + Facilities */}
                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F2] px-2.5 py-1 text-xs font-medium text-[#3B4042]">
                        <Users size={13} aria-hidden="true" />
                        <span>
                          {building.capacity != null
                            ? `${building.capacity.toLocaleString('id-ID')} kursi`
                            : 'Kapasitas menyusul'}
                        </span>
                      </span>
                      {(building.facilities ?? []).slice(0, 2).map(({ facility }) => (
                        <span
                          key={facility.id}
                          className="rounded-full bg-[#F4F5F2] px-2.5 py-1 text-xs font-medium text-[#3B4042]"
                        >
                          {facility.name}
                        </span>
                      ))}
                      {(building.facilities ?? []).length > 2 && (
                        <span className="rounded-full bg-[#F4F5F2] px-2.5 py-1 text-xs font-medium text-[#626A6C]">
                          +{(building.facilities ?? []).length - 2} fasilitas
                        </span>
                      )}
                    </div>

                    {/* Footer Info & Dual Action */}
                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between border-t border-[#E1E5E1] pt-3.5">
                        <Link
                          href={`/jadwal?gedung=${encodeURIComponent(building.id)}&purpose=${filters.purpose}`}
                          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-[#3B4042] hover:text-[#17191B]"
                        >
                          <Calendar size={14} aria-hidden="true" />
                          <span>Cek Jadwal WIB</span>
                        </Link>

                        <Link
                          href={`/gedung/${building.slug}?purpose=${filters.purpose}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#17191B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
                        >
                          <span>{filters.purpose === 'rental' ? 'Detail & Tarif' : 'Detail Gedung'}</span>
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          {data?.meta?.totalPages > 1 && (
            <nav aria-label="Halaman katalog" className="mt-12 flex flex-wrap items-center justify-center gap-2">
              {page > 1 && (
                <Link
                  href={pageHref(filters, page - 1)}
                  className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-5 text-sm font-semibold text-[#17191B] hover:border-[#17191B] hover:bg-[#F4F5F2]"
                >
                  Sebelumnya
                </Link>
              )}
              {Array.from({ length: data.meta.totalPages }, (_, index) => index + 1).map((pageNumber) => (
                <Link
                  key={pageNumber}
                  href={pageHref(filters, pageNumber)}
                  aria-current={page === pageNumber ? 'page' : undefined}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold transition-colors ${
                    page === pageNumber
                      ? 'border-[#17191B] bg-[#17191B] text-white'
                      : 'border-[#E1E5E1] bg-white text-[#17191B] hover:border-[#17191B] hover:bg-[#F4F5F2]'
                  }`}
                >
                  {pageNumber}
                </Link>
              ))}
              {page < data.meta.totalPages && (
                <Link
                  href={pageHref(filters, page + 1)}
                  className="inline-flex min-h-11 items-center rounded-full border border-[#E1E5E1] bg-white px-5 text-sm font-semibold text-[#17191B] hover:border-[#17191B] hover:bg-[#F4F5F2]"
                >
                  Berikutnya
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

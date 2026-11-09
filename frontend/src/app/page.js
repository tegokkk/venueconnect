import Image from 'next/image';
import Link from 'next/link';
import {
  Search,
  Calendar,
  Users,
  MapPin,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Building,
  RotateCcw,
  CheckCircle2,
  ChevronRight
} from 'lucide-react';

import { getBuildings, getAvailability } from '@/lib/api-client';
import { formatCurrencyAmount } from '@/lib/currency-format';
import BuildingPhoto from '@/components/building-photo';
import OpenAssistantButton from '@/components/open-assistant-button';
import AvailabilityCalendar from './jadwal/availability-calendar';
import { Button } from '@/components/ui/button';

export const instant = false;

export const metadata = {
  title: 'Beranda | VenueConnect Polinela',
  description: 'Layanan peminjaman gedung sivitas akademika Polinela dan penyewaan ruang untuk masyarakat umum.',
};

function formatRate(rate) {
  const price = formatCurrencyAmount(rate.amount, rate.currency);
  const unit = { hour: 'jam', day: 'hari', event: 'acara' }[rate.unit] ?? rate.unit;
  return price ? `${price} / ${unit}` : null;
}

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const page = Number.isInteger(Number(params.page)) && Number(params.page) > 0 ? Number(params.page) : 1;
  const filters = {
    q: typeof params.q === 'string' ? params.q.trim() : '',
    facility: typeof params.facility === 'string' ? params.facility.trim() : '',
    minCapacity: typeof params.minCapacity === 'string' ? params.minCapacity : '',
    tanggal: typeof params.tanggal === 'string' ? params.tanggal : ''
  };

  let result = null;
  let loadError = false;

  try {
    const payload = await getBuildings({ ...filters, page, pageSize: 8 });
    if (!payload.success || !Array.isArray(payload.data)) throw new Error('Invalid catalog response');

    let buildingsWithAvailability = payload.data;
    if (filters.tanggal) {
      const selectedDate = new Date(`${filters.tanggal}T00:00:00+07:00`);
      const nextDate = new Date(`${filters.tanggal}T23:59:59.999+07:00`);
      const availabilityResults = await Promise.allSettled(
        payload.data.map((building) =>
          getAvailability({
            buildingId: building.id,
            startDate: selectedDate.toISOString(),
            endDate: nextDate.toISOString()
          })
        )
      );

      buildingsWithAvailability = payload.data.filter((building, index) => {
        const item = availabilityResults[index];
        if (item.status !== 'fulfilled' || !item.value.success) {
          return true;
        }
        const unavailable = item.value.data?.unavailableSlots ?? [];
        return unavailable.length === 0;
      });
    }

    result = { ...payload, buildings: buildingsWithAvailability };
  } catch {
    loadError = true;
  }

  const buildings = result?.buildings ?? [];
  const filtered = Boolean(filters.q || filters.facility || filters.minCapacity || filters.tanggal);
  let rentalBuildings = [];

  try {
    const rentalPayload = await getBuildings({ purpose: 'rental', page: 1, pageSize: 4 });
    if (!rentalPayload.success || !Array.isArray(rentalPayload.data)) throw new Error('Invalid rental catalog response');
    rentalBuildings = rentalPayload.data;
  } catch {
    // silent
  }

  return (
    <div className="pb-16">

      {/* ═══════════════════════════════════════════════════
          HERO — Full-bleed editorial hero with floating search
          ═══════════════════════════════════════════════════ */}
      <section aria-label="Pencarian utama fasilitas gedung" className="relative min-h-[85svh] sm:min-h-[88svh] flex flex-col">
        {/* Full-bleed background photograph */}
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/gedung-gsg.png"
            alt="Tampak arsitektur Gedung Serba Guna Politeknik Negeri Lampung"
            fill
            priority
            sizes="100vw"
            style={{ objectPosition: 'center 65%' }}
            className="object-cover"
          />
          {/* Layered gradient: dark top for text, lighter mid, dark bottom for search */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(23,25,27,0.72) 0%, rgba(23,25,27,0.38) 42%, rgba(23,25,27,0.55) 72%, rgba(23,25,27,0.88) 100%)'
            }}
          />
        </div>

        {/* Content: headline + badge */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pt-24 pb-40 text-center sm:pt-28 sm:pb-52">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-tight text-white/90 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#86efac]" aria-hidden="true" />
            Politeknik Negeri Lampung · Sarana &amp; Prasarana
          </span>

          <h1 className="mt-6 max-w-3xl text-[36px] font-bold leading-[1.04] tracking-[-0.04em] text-white sm:text-[58px] lg:text-[72px] text-balance">
            Temukan Ruang untuk&nbsp;Kegiatan Anda
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
            Telusuri gedung kampus Polinela, periksa ketersediaan jadwal, dan ajukan peminjaman atau penyewaan dalam satu alur yang jelas.
          </p>
        </div>

        {/* Floating search dock — anchored to bottom of hero (responsive relative on mobile, absolute overlap on desktop) */}
        <div className="relative z-20 mx-auto -mt-14 px-4 sm:absolute sm:bottom-0 sm:left-0 sm:right-0 sm:mt-0 sm:translate-y-1/2 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <div className="editorial-search-dock rounded-[20px] p-5 shadow-2xl sm:p-6">
              <form action="/gedung" method="get">
                <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="lg:col-span-4">
                    <label htmlFor="search-q" className="mb-1.5 block text-xs font-semibold text-[#17191B]">
                      Gedung atau Area
                    </label>
                    <div className="relative">
                      <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" aria-hidden="true" />
                      <input
                        id="search-q"
                        name="q"
                        defaultValue={filters.q}
                        maxLength={100}
                        placeholder="GSG, Sakura, CB, QB..."
                        className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-[#F4F5F2] pl-10 pr-4 text-sm text-[#17191B] placeholder:text-[#8c9496] focus:border-[#17191B] focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-3">
                    <label htmlFor="search-tanggal" className="mb-1.5 block text-xs font-semibold text-[#17191B]">
                      Tanggal Rencana
                    </label>
                    <div className="relative">
                      <Calendar size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" aria-hidden="true" />
                      <input
                        id="search-tanggal"
                        name="tanggal"
                        type="date"
                        defaultValue={filters.tanggal}
                        className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-[#F4F5F2] pl-10 pr-3.5 text-sm text-[#17191B] focus:border-[#17191B] focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-3">
                    <label htmlFor="search-capacity" className="mb-1.5 block text-xs font-semibold text-[#17191B]">
                      Kapasitas Minimum
                    </label>
                    <div className="relative">
                      <Users size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#626A6C]" aria-hidden="true" />
                      <input
                        id="search-capacity"
                        name="minCapacity"
                        type="number"
                        min="1"
                        step="1"
                        defaultValue={filters.minCapacity}
                        placeholder="Jumlah peserta"
                        className="min-h-11 w-full rounded-full border border-[#E1E5E1] bg-[#F4F5F2] pl-10 pr-4 text-sm text-[#17191B] placeholder:text-[#8c9496] focus:border-[#17191B] focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-2">
                    <Button type="submit" variant="ink" className="w-full gap-2 px-5">
                      <Search size={15} aria-hidden="true" />
                      <span>Cari</span>
                    </Button>
                  </div>
                </div>

                {/* Quick shortcut pills */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E1E5E1] pt-3.5">
                  <span className="text-xs font-semibold text-[#3B4042]">Langsung ke:</span>
                  {[
                    { label: 'GSG', slug: 'gedung-gsg' },
                    { label: 'Sakura', slug: 'gedung-sakura' },
                    { label: 'Gedung CB', slug: 'gedung-cb' },
                    { label: 'Gedung QB', slug: 'gedung-qb' }
                  ].map((item) => (
                    <Link
                      key={item.slug}
                      href={`/gedung/${item.slug}`}
                      className="inline-flex min-h-8 items-center rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-3 py-1 text-xs font-medium text-[#17191B] transition-colors hover:border-[#17191B] hover:bg-white"
                    >
                      {item.label}
                    </Link>
                  ))}
                  {filtered && (
                    <Link
                      href="/"
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] hover:underline"
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      <span>Reset</span>
                    </Link>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          JELAJAHI GEDUNG KAMPUS — Photo card grid
          (Space above accounts for floating search dock overlap)
          ═══════════════════════════════════════════════════ */}
      <section
        id="katalog-internal"
        className="scroll-mt-8 mx-auto mt-10 max-w-[1280px] px-4 sm:mt-36 sm:px-6 lg:px-8"
        aria-labelledby="featured-buildings-title"
      >
        {/* Section header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="featured-buildings-title"
              className="text-[28px] font-bold tracking-[-0.028em] text-[#17191B] sm:text-[38px]"
            >
              Gedung &amp; Fasilitas Utama Kampus
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#626A6C] sm:text-base">
              Pilihan gedung dan ruang serbaguna untuk menunjang kegiatan akademik, organisasi mahasiswa, dan acara institusi.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {/* Prev / Next pagination arrows (decorative, navigation to /gedung) */}
            <Link
              href="/gedung"
              aria-label="Lihat semua gedung"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E1E5E1] bg-white text-[#17191B] transition-colors hover:border-[#17191B]"
            >
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {filtered && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#245C4D]/25 bg-[#E8F2EE] px-4 py-3 text-sm text-[#173B32]">
            <p>
              Menampilkan gedung untuk{' '}
              <strong>
                {[
                  filters.q && `kata kunci "${filters.q}"`,
                  filters.tanggal && `tanggal ${filters.tanggal}`,
                  filters.minCapacity && `kapasitas min. ${filters.minCapacity} orang`
                ]
                  .filter(Boolean)
                  .join(', ')}
              </strong>
              .
            </p>
            <Link href="/" className="font-semibold underline hover:text-[#17191B]">
              Hapus filter
            </Link>
          </div>
        )}

        {loadError ? (
          <div role="alert" className="rounded-2xl border border-[#854D0E]/30 bg-[#FEF3C7] p-6 text-sm text-[#854D0E]">
            Daftar gedung belum dapat dimuat. Periksa koneksi layanan, lalu muat ulang halaman.
          </div>
        ) : buildings.length === 0 ? (
          <div className="rounded-[20px] border border-[#E1E5E1] bg-[#F4F5F2]/50 p-10 text-center">
            <Building size={32} className="mx-auto text-[#626A6C]" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-[#17191B]">Tidak ada gedung yang cocok</h3>
            <p className="mt-1 text-sm text-[#626A6C]">Coba ubah kata kunci atau periksa seluruh daftar di katalog.</p>
            {filtered && (
              <Button asChild variant="outline" className="mt-4">
                <Link href="/">Reset Pencarian</Link>
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* 4-column responsive card grid */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {buildings.slice(0, 4).map((building) => {
                const externalRate =
                  building.rates?.find((item) => item.audienceType === 'EXTERNAL' && item.isBookable) ??
                  building.rates?.find((item) => item.audienceType === 'EXTERNAL');
                const rateText = externalRate ? formatRate(externalRate) : null;

                return (
                  <article
                    key={building.id}
                    className="card-hover-lift group relative flex flex-col overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white"
                  >
                    {/* Large photo */}
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      <BuildingPhoto
                        slug={building.slug}
                        name={building.name}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {/* Category badge top-left */}
                      <span className="absolute left-3 top-3 z-10 inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#17191B] shadow-sm backdrop-blur-sm">
                        {building.publicRentalEnabled ? 'Pinjam & Sewa' : 'Civitas Polinela'}
                      </span>
                      {/* Rate badge bottom-left to prevent horizontal collision */}
                      {rateText && (
                        <span className="absolute bottom-3 left-3 z-10 inline-flex items-center rounded-full bg-[#17191B]/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm shadow-sm">
                          {rateText}
                        </span>
                      )}
                    </div>

                    {/* Card body */}
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start gap-2">
                        <MapPin size={13} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                        <span className="truncate text-[11px] text-[#626A6C]">
                          {building.location || 'Kampus Utama Polinela'}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-bold leading-snug text-[#17191B] group-hover:text-[#245C4D] transition-colors">
                        <Link href={`/gedung/${building.slug}?purpose=loan`}>
                          {building.name}
                        </Link>
                      </h3>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-medium text-[#3B4042]">
                          <Users size={11} aria-hidden="true" />
                          {building.capacity != null
                            ? `${building.capacity.toLocaleString('id-ID')} kursi`
                            : 'Kapasitas menyusul'}
                        </span>
                        {(building.facilities ?? []).slice(0, 2).map(({ facility }) => (
                          <span
                            key={facility.id}
                            className="inline-flex items-center rounded-full bg-[#F4F5F2] px-2.5 py-1 text-[11px] font-medium text-[#3B4042]"
                          >
                            {facility.name}
                          </span>
                        ))}
                      </div>

                      <div className="mt-auto flex items-center justify-between border-t border-[#E1E5E1] pt-3.5 mt-4">
                        <Link
                          href={`/jadwal?gedung=${encodeURIComponent(building.id)}`}
                          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[#3B4042] hover:text-[#245C4D]"
                        >
                          <Calendar size={13} aria-hidden="true" />
                          Cek Jadwal
                        </Link>
                        <Link
                          href={`/gedung/${building.slug}?purpose=loan`}
                          className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-[#17191B] group-hover:text-[#245C4D]"
                        >
                          {rateText ? 'Detail & Tarif' : 'Detail Ruang'}
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* CTA */}
            <div className="mt-8 flex justify-center">
              <Button asChild variant="ink" className="px-7">
                <Link href="/gedung" className="inline-flex items-center gap-2">
                  <span>Lihat semua gedung</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </section>

      {/* ═══════════════════════════════════════════════════
          PILIH SKEMA — Dark panorama "Select your format" panel
          ═══════════════════════════════════════════════════ */}
      <section
        className="mx-auto mt-20 max-w-[1280px] px-4 sm:mt-28 sm:px-6 lg:px-8"
        aria-labelledby="format-selection-title"
      >
        <div className="relative overflow-hidden rounded-[28px]">
          {/* Background photo */}
          <Image
            src="/images/gedung-sakura.jpg"
            alt="Suasana gedung kegiatan kampus Politeknik Negeri Lampung"
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            style={{ objectPosition: 'center 55%' }}
            className="object-cover"
          />
          {/* Dark overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(23,25,27,0.92) 0%, rgba(23,25,27,0.78) 50%, rgba(23,25,27,0.88) 100%)'
            }}
          />

          <div className="relative z-10 p-8 sm:p-12 lg:p-14">
            {/* Top row: left title + right description (like reference) */}
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="lg:max-w-lg">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/80 backdrop-blur-sm">
                  Dua Jalur Pengajuan Resmi
                </span>
                <h2
                  id="format-selection-title"
                  className="mt-4 text-[30px] font-bold leading-tight tracking-[-0.03em] text-white sm:text-[44px]"
                >
                  Pilih skema layanan Anda
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-white/65 lg:pt-14 lg:text-right">
                Peminjaman fasilitas untuk sivitas akademika Polinela dan penyewaan gedung untuk masyarakat umum memiliki persyaratan berkas yang terpisah.
              </p>
            </div>

            {/* Format cards (like reference radio buttons) */}
            <div className="mt-10 grid gap-3 md:grid-cols-3">
              {[
                {
                  title: 'Peminjaman Civitas Polinela',
                  desc: 'Mahasiswa, dosen, jurusan, dan unit kerja internal dengan surat permohonan PDF.',
                  href: '/gedung?purpose=loan',
                  tag: 'Internal Kampus'
                },
                {
                  title: 'Penyewaan Gedung Umum',
                  desc: 'Instansi eksternal dan masyarakat umum sesuai ketetapan tarif & ketersediaan.',
                  href: '/gedung?purpose=rental',
                  tag: 'Luar Kampus'
                },
                {
                  title: 'Kalender Ketersediaan (WIB)',
                  desc: 'Periksa slot tanggal dan jam yang masih kosong sebelum menyusun surat pengajuan.',
                  href: '/jadwal',
                  tag: 'Cek Jadwal'
                }
              ].map((option) => (
                <Link
                  key={option.title}
                  href={option.href}
                  className="group flex items-center justify-between gap-4 rounded-[18px] border border-transparent bg-white/95 p-5 text-[#17191B] shadow-lg backdrop-blur-sm transition-all duration-200 hover:border-[#245C4D] hover:bg-white hover:shadow-xl"
                >
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#E8F2EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#245C4D]">
                      {option.tag}
                    </span>
                    <h3 className="mt-2 text-[15px] font-bold leading-snug tracking-tight text-[#17191B] group-hover:text-[#245C4D]">
                      {option.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#626A6C]">{option.desc}</p>
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#17191B] text-white transition-colors group-hover:bg-[#245C4D]">
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          JELAJAH CEPAT — "Cities where real estate is found faster"
          ═══════════════════════════════════════════════════ */}
      <section
        className="mx-auto mt-20 max-w-[1280px] px-4 sm:mt-28 sm:px-6 lg:px-8"
        aria-labelledby="quick-explore-title"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: editorial heading + thumbnail */}
          <div className="flex flex-col gap-6 lg:col-span-4">
            <div>
              <h2
                id="quick-explore-title"
                className="text-[28px] font-bold leading-[1.1] tracking-[-0.028em] text-[#17191B] sm:text-[36px]"
              >
                Pintasan Gedung &amp; Kategori Ruang
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#626A6C]">
                Pilih langsung gedung utama atau saring katalog berdasarkan kapasitas dan skema layanan.
              </p>
            </div>

            <div className="relative h-32 w-full overflow-hidden rounded-[18px] border border-[#E1E5E1] sm:h-40 lg:h-44">
              <Image
                src="/images/gedung-qb.jpg"
                alt="Gedung QB Politeknik Negeri Lampung"
                fill
                sizes="(max-width: 1024px) 100vw, 400px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#17191B]/60 via-transparent to-transparent" />
              <span className="absolute bottom-3 left-3 text-xs font-semibold text-white">Kampus Polinela</span>
            </div>
          </div>

          {/* Right: 2-col link grid */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-8">
            {[
              {
                label: 'Gedung Serba Guna (GSG)',
                meta: 'Kapasitas 300 kursi · Pinjam & Sewa',
                href: '/gedung/gedung-gsg'
              },
              {
                label: 'Gedung Sakura',
                meta: 'Pertemuan & akademik · Civitas',
                href: '/gedung/gedung-sakura?purpose=loan'
              },
              {
                label: 'Gedung CB',
                meta: 'Kegiatan kemahasiswaan · Civitas',
                href: '/gedung/gedung-cb?purpose=loan'
              },
              {
                label: 'Gedung QB',
                meta: 'Sarana akademik · Civitas',
                href: '/gedung/gedung-qb?purpose=loan'
              },
              {
                label: 'Ruang Kapasitas ≥ 100 Peserta',
                meta: 'Filter kapasitas menengah-besar',
                href: '/gedung?minCapacity=100'
              },
              {
                label: 'Katalog Penyewaan Umum',
                meta: `${rentalBuildings.length > 0 ? `${rentalBuildings.length} ruang tersedia` : 'Lihat daftar ruang sewa'}`,
                href: '/gedung?purpose=rental'
              },
              {
                label: 'Kalender Jadwal Terpadu',
                meta: 'Zona waktu WIB (UTC+7)',
                href: '/jadwal'
              },
              {
                label: 'Panduan & Tanya Asisten AI',
                meta: 'Bantuan prosedur & berkas',
                href: '/bantuan'
              }
            ].map((box) => (
              <Link
                key={box.label}
                href={box.href}
                className="group flex items-center justify-between gap-3 rounded-[16px] border border-[#E1E5E1] bg-white px-5 py-4 transition-all hover:border-[#17191B] hover:shadow-sm"
              >
                <div className="min-w-0">
                  <span className="truncate text-sm font-bold text-[#17191B] group-hover:text-[#245C4D]">
                    {box.label}
                  </span>
                  <p className="mt-0.5 truncate text-xs text-[#626A6C]">{box.meta}</p>
                </div>
                <ChevronRight
                  size={16}
                  className="shrink-0 text-[#cfd5d0] transition-transform group-hover:translate-x-0.5 group-hover:text-[#17191B]"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          WHY US — "Why users choose us" transparency section
          ═══════════════════════════════════════════════════ */}
      <section
        id="prosedur"
        className="scroll-mt-24 mx-auto mt-20 max-w-[1280px] px-4 sm:mt-28 sm:px-6 lg:px-8"
        aria-labelledby="steps-title"
      >
        <div className="rounded-[28px] border border-[#E1E5E1] bg-white overflow-hidden">
          <div className="grid lg:grid-cols-12">
            {/* Left: editorial large photo with caption overlay */}
            <div className="relative min-h-[280px] overflow-hidden lg:col-span-5 lg:min-h-full">
              <Image
                src="/images/gedung-cb.jpg"
                alt="Gedung CB Politeknik Negeri Lampung"
                fill
                sizes="(max-width: 1024px) 100vw, 480px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#17191B]/90 via-[#17191B]/30 to-transparent" />

              {/* Badge overlay */}
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                  <CheckCircle2 size={13} className="text-[#86efac]" aria-hidden="true" />
                  <span>Alur Terdokumentasi</span>
                </span>
                <p className="mt-3 text-sm font-medium leading-relaxed text-white/85">
                  Dari cek jadwal kosong hingga pemeriksaan berkas dan serah-terima di lapangan.
                </p>
              </div>
            </div>

            {/* Right: steps content */}
            <div className="p-8 sm:p-10 lg:col-span-7 lg:p-12">
              <div className="flex items-start justify-between gap-4">
                <p className="max-w-sm text-sm leading-relaxed text-[#626A6C]">
                  Alur peminjaman dan penyewaan gedung dirancang agar setiap tahapan dapat dipantau secara transparan.
                </p>
                <div className="relative hidden h-16 w-28 shrink-0 overflow-hidden rounded-[12px] border border-[#E1E5E1] sm:block">
                  <Image
                    src="/images/gedung-sakura.jpg"
                    alt="Gedung Sakura Polinela"
                    fill
                    sizes="112px"
                    className="object-cover"
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <h2
                  id="steps-title"
                  className="text-[26px] font-bold leading-[1.1] tracking-[-0.028em] text-[#17191B] sm:text-[34px]"
                >
                  Alur Peminjaman yang Transparan &amp; Terdokumentasi
                </h2>
                <OpenAssistantButton className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]">
                  <Sparkles size={14} className="text-[#86efac]" aria-hidden="true" />
                  <span>Tanya Asisten AI</span>
                </OpenAssistantButton>
              </div>

              {/* 3 stat pillars */}
              <div className="mt-8 grid gap-6 border-t border-[#E1E5E1] pt-8 sm:grid-cols-3">
                {[
                  {
                    step: '01',
                    title: 'Pilih Gedung & Skema',
                    desc: 'Tentukan apakah kegiatan termasuk peminjaman civitas Polinela atau penyewaan umum luar kampus.'
                  },
                  {
                    step: '02',
                    title: 'Periksa Jadwal & Syarat',
                    desc: 'Pastikan tanggal rencana belum terisi pada kalender WIB dan siapkan dokumen PDF yang dibutuhkan.'
                  },
                  {
                    step: '03',
                    title: 'Ajukan & Pantau Status',
                    desc: 'Kirim pengajuan, lalu pantau hasil verifikasi, tagihan, atau catatan revisi dari satu dasbor.'
                  }
                ].map((item) => (
                  <div key={item.step} className="space-y-2">
                    <span className="block text-4xl font-bold tracking-tight text-[#E1E5E1] sm:text-5xl">
                      {item.step}
                    </span>
                    <h3 className="text-sm font-bold text-[#17191B]">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#626A6C]">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-2">
                <Link
                  href="/prosedur"
                  className="inline-flex items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#245C4D]"
                >
                  <span>Pelajari seluruh prosedur</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          KALENDER JADWAL WIB — Preview embed
          ═══════════════════════════════════════════════════ */}
      <section
        id="jadwal"
        className="scroll-mt-24 mx-auto mt-20 max-w-[1280px] px-4 sm:mt-28 sm:px-6 lg:px-8"
        aria-labelledby="calendar-title"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F2EE] px-3 py-1 text-xs font-semibold text-[#173B32]">
              <Calendar size={13} aria-hidden="true" />
              <span>Ketersediaan Waktu (WIB)</span>
            </span>
            <h2
              id="calendar-title"
              className="mt-3 text-[26px] font-bold tracking-[-0.025em] text-[#17191B] sm:text-[34px]"
            >
              Pratinjau Kalender Ketersediaan
            </h2>
            <p className="mt-1.5 max-w-lg text-sm text-[#626A6C]">
              Periksa slot waktu kosong sebelum membuat pengajuan. Identitas pemohon tidak ditampilkan demi privasi.
            </p>
          </div>

          {buildings[0] && (
            <Button asChild variant="outline">
              <Link href={`/jadwal?gedung=${encodeURIComponent(buildings[0].id)}`} className="inline-flex items-center gap-2">
                <span>Buka Kalender Lengkap</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>

        {buildings[0] ? (
          <div className="rounded-[22px] border border-[#E1E5E1] bg-white p-4 sm:p-6">
            <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#17191B]">
              <Building size={16} className="text-[#245C4D]" aria-hidden="true" />
              <span>
                Menampilkan jadwal untuk: <strong>{buildings[0].name}</strong>
              </span>
            </p>
            <AvailabilityCalendar
              buildingId={buildings[0].id}
              buildingSlug={buildings[0].slug}
              buildingName={buildings[0].name}
            />
          </div>
        ) : (
          <div className="rounded-[20px] border border-[#E1E5E1] bg-white p-8 text-center text-sm text-[#626A6C]">
            Pilih salah satu gedung pada katalog di atas untuk memeriksa kalender ketersediaan.
          </div>
        )}
      </section>
    </div>
  );
}

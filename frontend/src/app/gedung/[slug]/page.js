import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  MapPin,
  Users,
  CheckCircle2,
  ShieldCheck,
  Banknote,
  Calendar,
  Info,
  Sparkles,
  Clock,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Building2,
  FileText
} from 'lucide-react';
import { ApiRequestError, getBuilding } from '@/lib/api-client';
import { formatCurrencyAmount } from '@/lib/currency-format';
import BuildingPhoto from '@/components/building-photo';
import AvailabilityCalendar from '../../jadwal/availability-calendar';
import TermsPanel from './terms-panel';

export const instant = false;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const building = await getBuilding(slug);
    if (building?.name) return { title: `${building.name} | VenueConnect Polinela` };
  } catch {
    // Page handles missing building
  }
  return { title: 'Detail Gedung | VenueConnect Polinela' };
}

function formatRate(rate) {
  const unit = {
    hour: 'jam',
    day: 'hari',
    event: 'acara',
  }[rate.unit] ?? rate.unit;
  const price = formatCurrencyAmount(rate.amount, rate.currency);
  if (!price) return 'Tarif belum dapat ditampilkan';

  return `${price} / ${unit}`;
}

export default async function BuildingDetail({ params, searchParams }) {
  const { slug } = await params;
  const query = await searchParams;
  let building;
  try {
    building = await getBuilding(slug);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) notFound();
  }

  if (!building?.id) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#FEF3C7] text-[#854D0E]">
          <Info size={28} aria-hidden="true" />
        </div>
        <h1 className="mb-2 text-2xl font-bold text-[#17191B]">Detail gedung belum dapat dimuat</h1>
        <p role="alert" className="mb-6 text-sm text-[#626A6C]">
          Layanan katalog sedang dalam pemeliharaan atau gedung tidak ditemukan. Silakan kembali ke daftar katalog.
        </p>
        <Link
          href="/gedung"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke katalog gedung</span>
        </Link>
      </div>
    );
  }

  const facilities = building.facilities ?? [];
  const purpose =
    query?.purpose === 'rental' && building.publicRentalEnabled
      ? 'rental'
      : building.internalLoanEnabled
      ? 'loan'
      : 'rental';
  const rates = purpose === 'rental' ? (building.rates ?? []).filter((rate) => rate.audienceType === 'EXTERNAL') : [];
  const primaryRate = rates[0] ? formatRate(rates[0]) : null;
  const bothModesAvailable = Boolean(building.internalLoanEnabled && building.publicRentalEnabled);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#626A6C]">
        <Link href="/" className="transition hover:text-[#17191B]">
          Beranda
        </Link>
        <ChevronRight size={13} className="text-[#626A6C]" aria-hidden="true" />
        <Link href={`/gedung?purpose=${purpose}`} className="transition hover:text-[#17191B]">
          {purpose === 'loan' ? 'Katalog Peminjaman Internal' : 'Katalog Penyewaan Umum'}
        </Link>
        <ChevronRight size={13} className="text-[#626A6C]" aria-hidden="true" />
        <span className="font-semibold text-[#17191B]">{building.name}</span>
      </nav>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/gedung?purpose=${purpose}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#17191B] hover:text-[#245C4D]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke katalog</span>
        </Link>

        {bothModesAvailable && (
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] p-1">
            <Link
              href={`/gedung/${building.slug}?purpose=loan`}
              aria-current={purpose === 'loan' ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                purpose === 'loan'
                  ? 'bg-[#17191B] text-white'
                  : 'text-[#3B4042] hover:text-[#17191B]'
              }`}
            >
              Skema Peminjaman Civitas
            </Link>
            <Link
              href={`/gedung/${building.slug}?purpose=rental`}
              aria-current={purpose === 'rental' ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                purpose === 'rental'
                  ? 'bg-[#17191B] text-white'
                  : 'text-[#3B4042] hover:text-[#17191B]'
              }`}
            >
              Skema Penyewaan Umum
            </Link>
          </div>
        )}
      </div>

      {/* Architectural Hero Showcase */}
      <div className="relative mb-8 overflow-hidden rounded-[24px] border border-[#E1E5E1] bg-[#1D252A]">
        <div className="relative min-h-[300px] w-full sm:min-h-[380px] lg:min-h-[430px]">
          <BuildingPhoto
            slug={building.slug}
            name={building.name}
            priority
            sizes="(max-width: 1280px) 100vw, 1200px"
            className="absolute inset-0 h-full w-full"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-[#17191B]/95 via-[#17191B]/45 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                {purpose === 'loan' ? 'Peminjaman Civitas Polinela' : 'Penyewaan Luar Kampus'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#86efac]/40 bg-[#166534]/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                <CheckCircle2 size={13} className="text-[#86efac]" aria-hidden="true" />
                <span>Gedung Aktif</span>
              </span>
            </div>

            <h1 className="mt-3 text-[28px] font-bold tracking-[-0.03em] text-white sm:text-[40px] lg:text-[48px] leading-[1.08]">
              {building.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={16} className="text-[#86efac]" aria-hidden="true" />
                <span>{building.location || 'Kampus Polinela'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users size={16} className="text-[#86efac]" aria-hidden="true" />
                <span>
                  {building.capacity != null
                    ? `Kapasitas hingga ${building.capacity.toLocaleString('id-ID')} orang`
                    : 'Kapasitas menunggu ketetapan pengelola'}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Layout Grid: Content + Sticky Action Panel */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left 2 Cols: Details & Tabs */}
        <div className="min-w-0 space-y-8 lg:col-span-2">
          {/* Section Navigation Pills */}
          <nav
            aria-label="Bagian detail gedung"
            className="flex max-w-full flex-wrap gap-1.5 rounded-2xl lg:sticky lg:top-17 lg:z-20 border border-[#E1E5E1] bg-white/95 p-1.5 shadow-xs backdrop-blur-md"
          >
            {[
              ['informasi', 'Informasi', Info],
              ['fasilitas', 'Fasilitas', Sparkles],
              ...(purpose === 'rental' ? [['tarif', 'Tarif Sewa', Banknote]] : []),
              ['jadwal', 'Jadwal WIB', Calendar],
              ['syarat', 'Syarat & Ketentuan', ShieldCheck],
            ].map(([id, label, IconComponent]) => (
              <a
                key={id}
                href={`#${id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 sm:px-4 py-2 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
              >
                <IconComponent size={15} className="text-[#245C4D]" aria-hidden="true" />
                <span>{label}</span>
              </a>
            ))}
          </nav>

          {/* Section: Informasi */}
          <section id="informasi" aria-labelledby="about-heading" className="scroll-mt-36 rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-8">
            <h2 id="about-heading" className="mb-3 text-xl font-bold tracking-tight text-[#17191B]">
              Informasi Gedung
            </h2>
            <p className="whitespace-pre-line text-base leading-relaxed text-[#3B4042]">
              {building.description || 'Deskripsi rinci untuk gedung ini belum dicantumkan oleh pengelola.'}
            </p>

            {/* Quick Fact Grid */}
            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-4">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#17191B] ring-1 ring-[#E1E5E1]">
                  <MapPin size={16} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[#626A6C]">Lokasi</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#17191B]">
                    {building.location || 'Kampus Polinela'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-4">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#17191B] ring-1 ring-[#E1E5E1]">
                  <Users size={16} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[#626A6C]">Kapasitas</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#17191B]">
                    {building.capacity != null
                      ? `${building.capacity.toLocaleString('id-ID')} orang`
                      : 'Menunggu ketetapan pengelola'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-4">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#245C4D] ring-1 ring-[#E1E5E1]">
                  <ShieldCheck size={16} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[#626A6C]">Status Katalog</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#166534]">
                    Aktif menerima pengajuan
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-4">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#17191B] ring-1 ring-[#E1E5E1]">
                  <Building2 size={16} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[#626A6C]">Skema Pengajuan Saat Ini</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#17191B]">
                    {purpose === 'loan' ? 'Peminjaman Civitas Polinela' : 'Penyewaan Umum / Eksternal'}
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          {/* Section: Fasilitas */}
          <section id="fasilitas" aria-labelledby="facilities-heading" className="scroll-mt-36 rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-8">
            <h2 id="facilities-heading" className="mb-4 text-xl font-bold tracking-tight text-[#17191B]">
              Sarana &amp; Fasilitas Ruang
            </h2>
            {facilities.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {facilities.map(({ facility, detail: facilityDetail }) => (
                  <li
                    key={facility.id}
                    className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-4"
                  >
                    <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#E8F2EE] text-[#173B32]">
                      <CheckCircle2 size={15} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17191B]">{facility.name}</p>
                      {(facilityDetail || facility.description) && (
                        <p className="mt-1 text-xs leading-relaxed text-[#626A6C]">{facilityDetail || facility.description}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/70 p-5 text-sm text-[#626A6C]">
                <p className="font-semibold text-[#17191B]">Daftar inventaris fasilitas belum dicantumkan</p>
                <p className="mt-1">
                  Rincian sarana teknis ruang ini sedang dilengkapi oleh Subbagian Rumah Tangga. Anda dapat menuliskan kebutuhan sarana pada kolom catatan saat mengajukan permohonan.
                </p>
              </div>
            )}
          </section>

          {/* Section: Tarif Sewa (Only for rental purpose) */}
          {purpose === 'rental' && (
            <section id="tarif" aria-labelledby="rates-heading" className="scroll-mt-36 rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-8">
              <h2 id="rates-heading" className="mb-2 text-xl font-bold tracking-tight text-[#17191B]">
                Ketentuan Tarif Penyewaan Umum
              </h2>
              <p className="mb-4 text-sm text-[#626A6C]">
                Daftar tarif berikut berlaku untuk pengajuan penyewaan luar kampus. Peminjaman kegiatan resmi internal civitas akademika Polinela menggunakan skema Peminjaman Civitas.
              </p>

              {rates.length > 0 ? (
                <div className="overflow-hidden rounded-2xl border border-[#E1E5E1]">
                  <ul className="divide-y divide-[#E1E5E1] bg-white">
                    {rates.map((rate) => (
                      <li key={rate.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#17191B]">{rate.name || 'Tarif Sewa Gedung'}</p>
                          {!rate.isBookable && (
                            <p className="mt-1 text-xs text-[#854D0E]">
                              Tarif referensi katalog; konfirmasi nominal tagihan akhir dilakukan oleh verifikator saat pengajuan diperiksa.
                            </p>
                          )}
                        </div>
                        <span className="rounded-full bg-[#E8F2EE] px-3.5 py-1.5 text-sm font-bold text-[#173B32]">
                          {formatRate(rate)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#854D0E]/30 bg-[#FEF3C7] p-4 text-sm text-[#854D0E]">
                  Nominal tarif sewa umum untuk gedung ini belum ditetapkan pada sistem. Anda tetap dapat memeriksa ketersediaan jadwal atau menghubungi pengelola.
                </div>
              )}
            </section>
          )}

          {/* Section: Jadwal */}
          <section id="jadwal" aria-labelledby="availability-heading" className="scroll-mt-36 rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="availability-heading" className="text-xl font-bold tracking-tight text-[#17191B]">
                  Kalender Ketersediaan Waktu (WIB)
                </h2>
                <p className="mt-1 text-sm text-[#626A6C]">
                  Pilih tanggal untuk memeriksa apakah gedung masih kosong atau sudah memiliki jadwal terkonfirmasi / pemeliharaan.
                </p>
              </div>
              <Link
                href={`/jadwal?gedung=${encodeURIComponent(building.id)}&purpose=${purpose}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-4 py-2 text-xs font-semibold text-[#17191B] hover:border-[#17191B] hover:bg-white"
              >
                <span>Buka Kalender Penuh</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <AvailabilityCalendar
              buildingId={building.id}
              buildingSlug={building.slug}
              buildingName={building.name}
              purpose={purpose}
            />
          </section>

          {/* Section: Syarat & Ketentuan */}
          <section id="syarat" aria-labelledby="terms-heading" className="scroll-mt-36 rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-8">
            <div className="mb-4 flex items-center gap-2">
              <FileText size={20} className="text-[#245C4D]" aria-hidden="true" />
              <h2 id="terms-heading" className="text-xl font-bold tracking-tight text-[#17191B]">
                Syarat &amp; Ketentuan Penggunaan
              </h2>
            </div>
            <TermsPanel buildingId={building.id} />
          </section>
        </div>

        {/* Right 1 Col: Sticky Booking Summary Card */}
        <aside className="min-w-0 lg:col-span-1">
          <div className="sticky top-24 rounded-[22px] border border-[#E1E5E1] bg-white p-6 shadow-xs">
            <div className="mb-4 border-b border-[#E1E5E1] pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">Langkah Pengajuan</span>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[#17191B]">{building.name}</h2>
              <p className="mt-1 text-xs text-[#626A6C]">{building.location || 'Kampus Polinela'}</p>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
                <dt className="text-[#626A6C]">Skema Layanan</dt>
                <dd className="text-right font-semibold text-[#173B32]">
                  {purpose === 'loan' ? 'Peminjaman Civitas' : 'Penyewaan Umum'}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
                <dt className="text-[#626A6C]">Kapasitas Ruang</dt>
                <dd className="text-right font-semibold text-[#17191B]">
                  {building.capacity != null ? `${building.capacity.toLocaleString('id-ID')} orang` : 'Menunggu ketetapan'}
                </dd>
              </div>

              {purpose === 'rental' && (
                <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
                  <dt className="text-[#626A6C]">Tarif Referensi</dt>
                  <dd className="text-right font-semibold text-[#17191B]">
                    {primaryRate ?? 'Menunggu ketetapan'}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
                <dt className="text-[#626A6C]">Dokumen Wajib</dt>
                <dd className="text-right font-semibold text-[#17191B]">Surat Permohonan (PDF)</dd>
              </div>

              <div className="flex items-center justify-between gap-2 border-b border-[#E1E5E1] pb-3">
                <dt className="text-[#626A6C]">Zona Waktu</dt>
                <dd className="text-right font-semibold text-[#17191B]">WIB (UTC+7)</dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-col gap-2.5">
              <a
                href="#jadwal"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#17191B] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] transition-colors hover:bg-[#F4F5F2]"
              >
                <Calendar size={16} className="text-[#245C4D]" aria-hidden="true" />
                <span>Cek Tanggal &amp; Jadwal Kosong</span>
              </a>
              <Link
                href={`/dashboard/ajukan?gedung=${building.slug}&purpose=${purpose}`}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#245C4D]"
              >
                <span>Ajukan di Dashboard</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <p className="text-center text-[11px] text-[#626A6C]">
                Permohonan peminjaman / penyewaan diajukan resmi melalui dasbor akun Anda.
              </p>
            </div>

            <div className="mt-5 space-y-2.5 border-t border-[#E1E5E1] pt-4 text-xs text-[#626A6C]">
              <div className="flex items-start gap-2">
                <Clock size={14} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                <span>Pemeriksaan bentrok jadwal otomatis terhadap agenda yang sudah disetujui.</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#245C4D]" aria-hidden="true" />
                <span>Keputusan persetujuan dan catatan revisi tercatat di dasbor pemohon.</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

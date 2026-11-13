import Link from 'next/link';
import {
  Sparkles,
  HelpCircle,
  ChevronDown,
  MapPin,
  Clock,
  Building2
} from 'lucide-react';
import AssistantPanel from './assistant-panel';
import ServiceInformation from '@/components/service-information';

export const metadata = {
  title: 'Pusat Bantuan & Panduan Layanan | VenueConnect Polinela',
  description: 'Tanyakan informasi gedung, fasilitas, tarif sewa luar kampus, dan ketersediaan VenueConnect Polinela.',
};

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Editorial Header Section */}
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-3.5 py-1 text-xs font-semibold text-[#17191B]">
          <HelpCircle size={13} className="text-[#245C4D]" aria-hidden="true" />
          <span>Pusat Bantuan &amp; Panduan Penggunaan</span>
        </div>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#17191B] sm:text-[40px] leading-[1.1]">
          Panduan Layanan &amp; Asisten AI
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#626A6C] sm:text-base">
          Temukan jawaban seputar prosedur peminjaman internal civitas akademika, pengajuan penyewaan umum, serta cara memeriksa ketersediaan jadwal gedung di Polinela.
        </p>
      </div>

      {/* AI Assistant Showcase Banner */}
      <section
        aria-labelledby="assistant-direct-heading"
        className="overflow-hidden rounded-[24px] border border-[#E1E5E1] bg-[#F4F5F2]/60 p-6 sm:p-8"
      >
        <div className="grid items-start gap-8 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#17191B] px-3 py-1 text-xs font-semibold text-white">
              <Sparkles size={13} className="text-[#86efac]" aria-hidden="true" />
              <span>Asisten Pencarian Katalog</span>
            </div>
            <h2 id="assistant-direct-heading" className="text-2xl font-bold tracking-tight text-[#17191B]">
              Tanya Asisten VenueConnect
            </h2>
            <p className="text-sm leading-relaxed text-[#3B4042]">
              Gunakan panel percakapan di samping untuk menanyakan kapasitas ruangan yang tercatat di katalog, daftar fasilitas, maupun langkah pengajuan permohonan.
            </p>
            <div className="rounded-2xl border border-[#E1E5E1] bg-white p-4 text-xs leading-relaxed text-[#626A6C]">
              <strong className="block text-[#17191B]">Catatan Penting:</strong>
              Jawaban asisten AI merupakan panduan awal berdasarkan data katalog. Keputusan persetujuan peminjaman atau penyewaan tetap diterbitkan oleh Subbagian Rumah Tangga Polinela.
            </div>
          </div>

          <div className="overflow-hidden rounded-[20px] border border-[#E1E5E1] bg-white lg:col-span-3">
            <div className="flex items-center gap-2 border-b border-[#E1E5E1] bg-[#17191B] px-4 py-3 text-white">
              <Sparkles size={15} className="text-[#86efac]" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Konsultasi Langsung di Halaman
              </h3>
            </div>
            <div className="max-h-[28rem] overflow-y-auto">
              <AssistantPanel instanceId="help-page" />
            </div>
          </div>
        </div>
      </section>

      {/* Pertanyaan yang sering diajukan (FAQ) */}
      <section aria-labelledby="faq-heading" className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E1E5E1] pb-3">
          <HelpCircle size={20} className="text-[#245C4D]" aria-hidden="true" />
          <h2 id="faq-heading" className="text-xl font-bold tracking-tight text-[#17191B]">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h2>
        </div>

        <div className="space-y-3">
          {[
            [
              'Bagaimana mencari gedung yang sesuai dengan kebutuhan acara?',
              <>
                Buka <Link href="/gedung" className="font-semibold text-[#245C4D] underline hover:text-[#173B32]">katalog gedung</Link>,
                pilih skema layanan (Peminjaman Internal atau Penyewaan Umum), lalu gunakan filter nama gedung, tanggal rencana, kapasitas minimum, atau fasilitas.
              </>,
            ],
            [
              'Bagaimana cara memeriksa ketersediaan tanggal gedung?',
              <>
                Kunjungi halaman <Link href="/jadwal" className="font-semibold text-[#245C4D] underline hover:text-[#173B32]">kalender jadwal</Link>.
                Kalender publik menampilkan status ketersediaan slot dalam Waktu Indonesia Barat (WIB) tanpa mengekspos nama kegiatan internal pemohon lain.
              </>,
            ],
            [
              'Apa perbedaan alur peminjaman internal dan penyewaan luar kampus?',
              'Peminjaman internal diperuntukkan bagi mahasiswa, dosen, jurusan, dan unit kerja Polinela dengan melampirkan surat permohonan PDF. Penyewaan luar kampus diperuntukkan bagi instansi eksternal atau masyarakat umum pada gedung yang membuka layanan sewa.',
            ],
            [
              'Dokumen apa yang wajib disiapkan saat mengajukan permohonan?',
              'Pemohon wajib menyiapkan surat permohonan atau proposal kegiatan resmi dalam format PDF (maksimal 5 MB) yang diunggah pada langkah pengajuan maupun halaman detail pengajuan.',
            ],
            [
              'Bagaimana jika pengajuan saya berstatus "Perlu perbaikan"?',
              'Buka detail pengajuan di dasbor pemohon, baca alasan revisi dari petugas verifikasi, unggah dokumen perbaikan bila diminta, lalu klik tombol "Kirim ulang pengajuan".',
            ],
            [
              'Apakah jawaban dari asisten AI merupakan persetujuan resmi?',
              'Tidak. Asisten AI hanya membantu menelusuri data katalog dan prosedur. Persetujuan penggunaan ruang dan surat izin resmi sepenuhnya diputuskan oleh Subbagian Rumah Tangga Polinela.',
            ],
          ].map(([question, answer], idx) => (
            <details
              key={question}
              id={`faq-item-${idx}`}
              className="group overflow-hidden rounded-[18px] border border-[#E1E5E1] bg-white p-4 transition-colors hover:border-[#17191B]"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-[#17191B]">
                <span className="text-base">{question}</span>
                <ChevronDown
                  size={18}
                  className="shrink-0 text-[#626A6C] transition-transform duration-150 group-open:rotate-180 group-open:text-[#17191B]"
                  aria-hidden="true"
                />
              </summary>
              <div className="mt-3 border-t border-[#E1E5E1] pt-3 text-sm leading-relaxed text-[#3B4042]">
                {answer}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Institutional Management Info Section */}
      <ServiceInformation />
      <section aria-labelledby="contact-heading" className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 sm:p-8">
        <h2 id="contact-heading" className="text-lg font-bold tracking-tight text-[#17191B]">
          Unit Pengelola Layanan Fisik
        </h2>
        <p className="mt-1 text-sm text-[#626A6C]">
          Koordinasi teknis serah-terima ruang, pemeriksaan berkas fisik, dan pengelolaan inventaris dilaksanakan oleh unit terkait di Politeknik Negeri Lampung.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/75 p-4">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#17191B] ring-1 ring-[#E1E5E1]">
              <Building2 size={16} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Unit Kerja</p>
              <p className="mt-1 text-sm font-bold text-[#17191B]">Subbagian Rumah Tangga</p>
              <p className="mt-0.5 text-xs text-[#626A6C]">Bagian Umum Polinela</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/75 p-4">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#17191B] ring-1 ring-[#E1E5E1]">
              <MapPin size={16} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Lokasi Kampus</p>
              <p className="mt-1 text-sm font-bold text-[#17191B]">Kampus Utama Polinela</p>
              <p className="mt-0.5 text-xs text-[#626A6C]">Jl. Soekarno Hatta No. 10, Rajabasa, Bandar Lampung</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#E1E5E1] bg-[#F4F5F2]/75 p-4">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FEF3C7] text-[#854D0E]">
              <Clock size={16} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Kontak &amp; Jam Layanan</p>
              <p className="mt-1 text-sm font-bold text-[#17191B]">Menunggu Ketetapan</p>
              <p className="mt-0.5 text-xs text-[#626A6C]">
                Nomor kontak loket dan jam operasional resmi akan ditampilkan setelah ditetapkan pengelola.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

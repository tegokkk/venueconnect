import Link from 'next/link';
import {
  FileText,
  Calendar,
  CreditCard,
  Key,
  Clock,
  ShieldCheck,
  ArrowRight,
  GraduationCap,
  Building2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ChevronRight,
  Sparkles
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import OpenAssistantButton from '@/components/open-assistant-button';

export const metadata = {
  title: 'Prosedur Peminjaman & Penyewaan Gedung | VenueConnect Polinela',
  description:
    'Panduan resmi dan alur tata cara peminjaman fasilitas bagi civitas akademika Polinela serta penyewaan umum bagi instansi atau masyarakat luar kampus.',
};

const CIVITAS_STEPS = [
  {
    step: '01',
    title: 'Pemeriksaan Jadwal & Ruang',
    desc: 'Buka kalender ketersediaan (WIB) untuk memastikan gedung yang dituju bebas dari peminjaman atau kegiatan kampus lain pada tanggal dan jam yang direncanakan.',
    badge: 'Mandiri via Web',
  },
  {
    step: '02',
    title: 'Pengisian Formulir & Dokumen',
    desc: 'Masuk dengan akun institusi yang telah diotorisasi. Ajukan verifikasi KTM atau kartu institusi melalui Profil & Identitas bila kategori Anda masih umum. Lengkapi kegiatan dan jadwal; mahasiswa wajib mengunggah proposal PDF maksimal 5 MB pada pengajuan.',
    badge: 'Unggah Berkas',
  },
  {
    step: '03',
    title: 'Verifikasi & Persetujuan',
    desc: 'Pengelola Subbagian Rumah Tangga memeriksa kesesuaian dokumen dan menyetujui peminjaman tanpa dipungut biaya sewa gedung. Status dapat dipantau langsung di dashboard akun.',
    badge: 'Pemeriksaan Petugas',
  },
  {
    step: '04',
    title: 'Serah-Terima Kunci & Penggunaan',
    desc: 'Pada hari pelaksanaan, petugas gedung melakukan serah-terima kunci fisik dan pencatatan kondisi ruang sebelum serta sesudah acara hingga tuntas.',
    badge: 'Di Lapangan',
  },
];

const RENTAL_STEPS = [
  {
    step: '01',
    title: 'Pilih Fasilitas & Cek Tarif Resmi',
    desc: 'Pilih gedung pada katalog penyewaan luar kampus. Setiap tarif resmi diatur berdasarkan ketetapan pimpinan kampus Polinela dengan durasi dan peruntukan jelas.',
    badge: 'Transparan',
  },
  {
    step: '02',
    title: 'Pengajuan Penyewaan',
    desc: 'Daftar dengan email, nomor WhatsApp, dan identitas diri (KTP, SIM, atau paspor), lalu verifikasi email. Lengkapi rincian acara, jadwal, fasilitas dan konfirmasi tarif pada formulir penyewaan.',
    badge: 'Akun Terverifikasi',
  },
  {
    step: '03',
    title: 'Instruksi Pembayaran & Konfirmasi',
    desc: 'Setelah jadwal dan kesiapan ruang disetujui, sistem menerbitkan instruksi pembayaran resmi. Pemohon melakukan pembayaran sesuai tenggat dan mengunggah bukti bayar.',
    badge: 'Verifikasi Petugas',
  },
  {
    step: '04',
    title: 'Penerbitan Izin & Pelaksanaan Acara',
    desc: 'Setelah pembayaran terverifikasi oleh bendahara/pengelola, izin resmi diterbitkan. Petugas memfasilitasi persiapan dan serah-terima ruang pada hari H.',
    badge: 'Terjadwal Resmi',
  },
];

const FAQS = [
  {
    q: 'Berapa hari sebelum acara pengajuan harus dikirimkan?',
    a: 'Ajukan sebelum waktu kegiatan dan sediakan waktu untuk pemeriksaan pengelola. Batas minimum pengajuan serta target waktu pemeriksaan mengikuti ketetapan resmi yang ditampilkan pada informasi layanan.',
  },
  {
    q: 'Apakah peminjaman oleh civitas Polinela dikenakan biaya?',
    a: 'Tidak. Kegiatan resmi akademik dan kemahasiswaan Polinela bebas biaya sewa gedung. Namun, pemohon wajib bertanggung jawab penuh atas kebersihan, keutuhan fasilitas, dan ketertiban selama acara.',
  },
  {
    q: 'Format dan ukuran dokumen apa saja yang didukung?',
    a: 'Pendaftaran wajib menyertakan nomor WhatsApp dan identitas sesuai kategori: KTM mahasiswa, kartu pegawai/identitas institusi, atau identitas diri untuk umum. Berkas berupa PDF, JPG, atau PNG maksimal 5 MB. Dokumen permohonan atau proposal kegiatan tetap wajib PDF maksimal 5 MB. Perbaikan identitas dikirim melalui Profil & Identitas.',
  },
  {
    q: 'Bagaimana jika jadwal yang diajukan bentrok dengan kegiatan kampus?',
    a: 'Sistem VenueConnect Polinela secara otomatis menolak pengajuan yang bertabrakan waktu dengan jadwal yang sudah disetujui atau diblokir. Anda dapat memilih alternatif waktu lain melalui kalender ketersediaan.',
  },
  {
    q: 'Bagaimana cara konfirmasi pembayaran untuk penyewa luar kampus?',
    a: 'Setelah pengajuan disetujui pengelola, tautan konfirmasi pembayaran akan muncul di menu Dashboard / Akun Anda. Cukup transfer ke rekening resmi yang ditampilkan pada detail pembayaran dan unggah foto/tangkapan layar bukti setor.',
  },
];

export default function ProsedurPage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-12 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#626A6C]">
        <Link href="/" className="hover:text-[#17191B] transition-colors">
          Beranda
        </Link>
        <ChevronRight size={13} className="text-[#626A6C]/60" />
        <span className="font-semibold text-[#17191B]">Prosedur Layanan</span>
      </nav>

      {/* Hero Header */}
      <header className="max-w-3xl space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#E1E5E1] bg-white px-3.5 py-1 text-xs font-semibold text-[#17191B] shadow-2xs">
          <ShieldCheck size={14} className="text-[#245C4D]" aria-hidden="true" />
          <span>Panduan Resmi Operasional Fasilitas Polinela</span>
        </div>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#17191B] sm:text-4xl lg:text-5xl text-balance">
          Prosedur Penggunaan Gedung &amp; Fasilitas Kampus
        </h1>
        <p className="text-base leading-relaxed text-[#626A6C] sm:text-lg">
          Panduan terpadu tata cara peminjaman ruangan bagi civitas akademika Polinela serta skema penyewaan resmi untuk masyarakat umum, instansi pemerintah, dan lembaga mitra.
        </p>
      </header>

      {/* Skema Pilihan Cepat (2 Column Switcher Cards) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Civitas Card */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#E1E5E1] bg-white p-7 shadow-xs">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#E8F2EE] text-[#173B32]">
                <GraduationCap size={24} aria-hidden="true" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">Khusus Internal Kampus</span>
                <h2 className="font-serif text-xl font-bold text-[#17191B]">Peminjaman Civitas Polinela</h2>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#626A6C]">
              Bagi mahasiswa (BEM, DPM, HMJ, UKM), dosen, dan tenaga kependidikan Politeknik Negeri Lampung. Digunakan untuk kegiatan akademik, seminar, ormawa, dan seremonial resmi institusi.
            </p>
            <ul className="space-y-2 text-xs text-[#3B4042]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#245C4D]" />
                <span>Bebas biaya sewa gedung (Gratis untuk kegiatan resmi kampus)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#245C4D]" />
                <span>Wajib melampirkan scan KTM / Identitas Civitas aktif</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#245C4D]" />
                <span>Surat permohonan kegiatan yang disahkan pimpinan/pembina (PDF)</span>
              </li>
            </ul>
          </div>
          <div className="mt-6 pt-5 border-t border-[#E1E5E1]">
            <Link href="/gedung?purpose=loan">
              <Button className="w-full rounded-full gap-2 font-semibold">
                <span>Ajukan Peminjaman Civitas</span>
                <ArrowRight size={15} />
              </Button>
            </Link>
          </div>
        </div>

        {/* Umum Card */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#E1E5E1] bg-white p-7 shadow-xs">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#F4F5F2] text-[#17191B]">
                <Building2 size={24} aria-hidden="true" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Masyarakat &amp; Lembaga Luar</span>
                <h2 className="font-serif text-xl font-bold text-[#17191B]">Penyewaan Gedung Umum</h2>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#626A6C]">
              Bagi masyarakat umum, perusahaan, organisasi profesi, dan event organizer. Mendukung kegiatan resepsi pernikahan, expo, konferensi publik, dan pameran.
            </p>
            <ul className="space-y-2 text-xs text-[#3B4042]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#245C4D]" />
                <span>Mengacu pada tarif sewa resmi yang ditetapkan pengelola</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#245C4D]" />
                <span>Melampirkan KTP penanggung jawab &amp; surat permohonan resmi</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#245C4D]" />
                <span>Pembayaran resmi via rekening / kas penampung Polinela</span>
              </li>
            </ul>
          </div>
          <div className="mt-6 pt-5 border-t border-[#E1E5E1]">
            <Link href="/gedung?purpose=rental">
              <Button variant="outline" className="w-full rounded-full gap-2 font-semibold">
                <span>Lihat Katalog &amp; Tarif Sewa</span>
                <ArrowRight size={15} />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Tahapan Rinci: Peminjaman Civitas */}
      <section className="space-y-6 rounded-[24px] border border-[#E1E5E1] bg-white p-6 sm:p-10 shadow-xs">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">Alur Tahapan 1</span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#17191B]">Tahapan Peminjaman Civitas Polinela</h2>
          <p className="mt-1 text-sm text-[#626A6C]">
            Langkah-langkah terstruktur bagi mahasiswa dan dosen untuk meminjam ruang kuliah, aula, atau laboratorium kampus.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CIVITAS_STEPS.map((s) => (
            <div key={s.step} className="flex flex-col justify-between rounded-[20px] border border-[#E1E5E1] bg-[#F4F5F2]/40 p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-serif text-2xl font-bold text-[#17191B]">{s.step}</span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#245C4D] border border-[#E1E5E1]">
                    {s.badge}
                  </span>
                </div>
                <h3 className="mt-3 font-serif font-bold text-[#17191B]">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#626A6C]">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Tahapan Rinci: Penyewaan Umum */}
      <section className="space-y-6 rounded-[24px] border border-[#E1E5E1] bg-white p-6 sm:p-10 shadow-xs">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#626A6C]">Alur Tahapan 2</span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#17191B]">Tahapan Penyewaan Gedung Luar Kampus</h2>
          <p className="mt-1 text-sm text-[#626A6C]">
            Langkah-langkah bagi pemohon eksternal mulai dari verifikasi tanggal, persetujuan syarat sewa, hingga pelunasan dan serah-terima.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {RENTAL_STEPS.map((s) => (
            <div key={s.step} className="flex flex-col justify-between rounded-[20px] border border-[#E1E5E1] bg-[#F4F5F2]/40 p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-serif text-2xl font-bold text-[#17191B]">{s.step}</span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#17191B] border border-[#E1E5E1]">
                    {s.badge}
                  </span>
                </div>
                <h3 className="mt-3 font-serif font-bold text-[#17191B]">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#626A6C]">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Dokumen & Persyaratan Resmi */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 shadow-xs">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#E8F2EE] text-[#173B32]">
            <FileText size={20} />
          </div>
          <h3 className="mt-4 font-serif font-bold text-[#17191B]">Format Berkas Proposal</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#626A6C]">
            Proposal atau surat permohonan resmi wajib diunggah dalam format satu berkas PDF dengan ukuran maksimal 5 MB. Dokumen harus memuat susunan panitia, estimasi waktu, dan jumlah peserta.
          </p>
        </div>

        <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 shadow-xs">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#F4F5F2] text-[#17191B]">
            <Clock size={20} />
          </div>
          <h3 className="mt-4 font-serif font-bold text-[#17191B]">Ketentuan Waktu (WIB)</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#626A6C]">
            Seluruh jadwal penggunaan mengacu pada Waktu Indonesia Barat (WIB). Pengajuan waktu harus memperhitungkan waktu persiapan (gladi resik) dan pembersihan ruangan setelah acara.
          </p>
        </div>

        <div className="rounded-[24px] border border-[#E1E5E1] bg-white p-6 shadow-xs">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#F4F5F2] text-[#17191B]">
            <Key size={20} />
          </div>
          <h3 className="mt-4 font-serif font-bold text-[#17191B]">Serah-Terima &amp; Kondisi</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#626A6C]">
            Kunci gedung hanya diserahkan kepada penanggung jawab yang tercatat di sistem setelah surat tugas diverifikasi. Ruangan wajib dikembalikan dalam kondisi bersih dan utuh.
          </p>
        </div>
      </section>

      {/* FAQ Prosedur Accordion Section */}
      <section className="rounded-[24px] border border-[#E1E5E1] bg-[#F4F5F2]/60 p-6 sm:p-10 shadow-xs">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">Tanya Jawab</span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#17191B]">Pertanyaan Seputar Prosedur</h2>
          <p className="mt-1 text-sm text-[#626A6C]">
            Pertanyaan yang sering diajukan mengenai persyaratan, waktu pengajuan, dan pembayaran fasilitas.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {FAQS.map((faq, idx) => (
            <details
              key={idx}
              className="group rounded-[18px] border border-[#E1E5E1] bg-white p-5 transition-all open:shadow-xs"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif font-bold text-[#17191B]">
                <span>{faq.q}</span>
                <span className="text-xl leading-none text-[#626A6C] transition-transform duration-200 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-xs leading-relaxed text-[#626A6C] border-t border-[#E1E5E1] pt-3">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="rounded-[24px] border border-[#E1E5E1] bg-[#17191B] p-8 sm:p-10 text-white shadow-lg">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
              <Sparkles size={13} className="text-[#86efac]" />
              <span>Butuh Bantuan Lebih Cepat?</span>
            </span>
            <h2 className="font-serif text-2xl font-bold sm:text-3xl text-white">
              Konsultasikan Kegiatan Anda dengan Asisten AI
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">
              Tanyakan ketersediaan kapasitas gedung, rincian fasilitas penunjang, atau estimasi tarif sewa dalam bahasa sehari-hari.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            <OpenAssistantButton className="min-h-11 w-full sm:w-auto justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] shadow-xs transition-colors hover:bg-[#F4F5F2]">
              <Sparkles size={15} className="text-[#245C4D]" aria-hidden="true" />
              <span>Tanya Asisten AI Sekarang</span>
            </OpenAssistantButton>
            <Link href="/jadwal" className="w-full sm:w-auto">
              <Button variant="outline" className="min-h-11 w-full sm:w-auto rounded-full border-white/25 bg-transparent px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 hover:text-white">
                Lihat Kalender Ketersediaan
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}


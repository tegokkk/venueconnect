import Link from 'next/link';
import ServiceInformation from '@/components/service-information';

export const metadata = { title: 'Informasi Penggunaan Data | VenueConnect Polinela' };

export default function PrivacyPage() {
  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-sm leading-relaxed sm:px-6">
    <h1 className="text-2xl font-bold">Informasi Penggunaan Data</h1>
    <p>Pendaftaran akun meminta nama, email, nomor WhatsApp, kata sandi, kategori pendaftar, dan satu berkas identitas: KTM bagi mahasiswa, kartu pegawai atau identitas institusi bagi dosen/pegawai, serta KTP, SIM, atau paspor bagi masyarakat umum. Email digunakan untuk verifikasi akun dan pengaturan ulang kata sandi. Nomor WhatsApp digunakan sebagai kontak pemohon dan wajib disertakan pada pengajuan; nomor hanya dapat diakses pemilik akun serta pengelola yang berwenang.</p>
    <section className="space-y-2"><h2 className="text-lg font-bold">Verifikasi identitas pendaftar</h2><p>Berkas identitas dikirim saat pendaftaran dan disimpan privat. Setelah email diverifikasi, ADMIN memeriksa identitas sesuai kategori. Pemilik akun dan ADMIN pemeriksa dapat mengunduh berkas; aktivitas pemeriksaan dan unduhan dicatat. Perbaikan berkas dikirim melalui Profil &amp; Identitas. Memilih kategori belum memberikan akses internal; persetujuan identitas umum mempertahankan kategori umum.</p></section>
    <section className="space-y-2"><h2 className="text-lg font-bold">Pengajuan dan pembayaran</h2><p>Data kegiatan, jadwal, dokumen permohonan dan bukti transfer digunakan untuk proses peminjaman/penyewaan, persetujuan, verifikasi pembayaran serta serah-terima. Akses mengikuti peran dan penugasan. Kalender publik tidak menampilkan identitas pemohon atau nama kegiatan internal.</p></section>
    <section className="space-y-2"><h2 className="text-lg font-bold">Penyimpanan di browser dan bantuan AI</h2><p>Browser dapat menyimpan kemajuan formulir sementara dan pengenal acak untuk statistik kunjungan publik. Pengaturan privasi browser yang didukung dihormati oleh pencatatan trafik. Jangan memasukkan dokumen identitas, kata sandi, atau data rahasia ke percakapan AI.</p></section>
    <section className="space-y-2"><h2 className="text-lg font-bold">Masa simpan, koreksi dan penghapusan</h2><p>Masa simpan mengikuti ketetapan yang diterbitkan pada informasi layanan di bawah. Gunakan kontak resmi tersebut untuk permintaan koreksi atau penghapusan. Jika ketetapan dan kontak belum tersedia, penerimaan berkas identitas dan pengajuan sewa pada lingkungan produksi ditahan sampai informasi yang diperlukan dilengkapi.</p></section>
    <ServiceInformation />
    <Link href="/bantuan" className="inline-flex min-h-11 items-center font-semibold underline">Kembali ke pusat bantuan</Link>
  </div>;
}

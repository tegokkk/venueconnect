# DESIGN.md — Prompt rombak UI menyeluruh VenueConnect Polinela

> **Gunakan dokumen ini sebagai prompt kerja untuk agen desain/implementasi UI.** Rombak pengalaman dan tampilan frontend dari fondasi sampai tiap layar dengan **gambar referensi di bawah sebagai acuan visual utama**. Pertahankan aturan bisnis dan data aplikasi yang benar.

![Referensi visual: situs properti dengan hero foto kota, bidang putih editorial, kartu foto, pencarian melayang, dan bagian panorama gelap](docs/assets/ui-reference-real-estate.png)

File referensi: `docs/assets/ui-reference-real-estate.png`. Gambar ini adalah **referensi desain**, bukan aset untuk dipublikasikan di aplikasi. Jangan salin logo, foto New York, nama merek, listing properti, angka statistik, teks, atau mockup ponselnya ke VenueConnect.

## Prompt utama

Anda bekerja pada repo **VenueConnect Polinela**, layanan pencarian gedung, pengecekan jadwal, peminjaman internal, penyewaan publik, pengajuan, persetujuan, pembayaran, dan serah-terima fasilitas kampus. **Rombak seluruh frontend**, bukan sekadar mengganti warna atau membulatkan kartu. Terapkan bahasa visual gambar referensi: foto arsitektur berskala besar, bidang putih yang tegas, tipografi hitam yang percaya diri, ruang lega, pencarian ringkas yang menonjol, kartu gedung berbasis foto, panel panorama gelap, dan komposisi editorial yang tertata. Terjemahkan semuanya ke gedung dan kebutuhan kampus Polinela.

Kerjakan perubahan nyata pada `frontend/`, bukan hanya memberi saran. Mulai dengan audit layar dan komponen yang ada, bangun sistem desain baru yang terpusat, terapkan ke semua alur, lalu verifikasi hasilnya di browser pada beberapa ukuran layar. Mulai dari beranda sebagai standar visual, kemudian teruskan gaya yang sama ke katalog, detail, wizard, dashboard pemohon, dan operator. Pastikan halaman, state, copy, navigasi, aksesibilitas, dan alur tugas mendapat perhatian setara. Pertahankan integrasi API, izin berbasis role, validasi, serta aturan booking yang sudah ada. Jangan mengarang kebijakan atau data institusi untuk mengisi kekosongan UI.

### Definisi hasil akhir

1. Beranda langsung terbaca sebagai produk baru yang terinspirasi kuat oleh gambar referensi, dengan foto gedung/kampus, frame putih, pencarian, kartu, dan susunan editorial yang nyata di kode.
2. Pengguna baru dapat memahami **gedung → jadwal → syarat/tarif → pengajuan** tanpa menebak langkah berikutnya.
3. Pemohon dapat memahami status, alasan keputusan, dan tindakan selanjutnya dari satu halaman detail.
4. Operator dapat menemukan pekerjaan yang relevan, memindai antrean, mengambil keputusan, dan melihat umpan balik yang jelas.
5. Semua layar memakai bahasa visual, ukuran, komponen, dan pola interaksi yang konsisten.
6. UI tetap dapat dipakai dengan keyboard, pembaca layar, zoom, koneksi lambat, dan layar sempit.
7. Tidak ada klaim visual atau teks yang menyatakan layanan, tarif, kapasitas, fasilitas, pembayaran, atau kebijakan sudah resmi bila sumbernya belum disahkan.

## Konteks repo dan urutan rujukan

**Aplikasi:** Next.js App Router 16, React 19, Tailwind CSS 4, komponen Radix/shadcn yang sudah ada, ikon Lucide. Kode utama berada di `frontend/src/app/` dan `frontend/src/components/`. Aset foto berada di `frontend/public/images/`. Baca `frontend/AGENTS.md` dan dokumentasi Next.js lokal yang diwajibkannya sebelum mengubah kode Next.js.

Gunakan urutan berikut bila rujukan berbeda:

1. **Arah visual:** gambar pada `docs/assets/ui-reference-real-estate.png` dan penerjemahannya dalam dokumen ini.
2. **Fungsi, kebijakan, dan data:** keputusan produk terkini pada `docs/21-kesiapan-rilis-2026-11-04.md`, kode yang sedang berjalan, serta data/API nyata.
3. **Batasan dan alur:** `docs/10-baseline-kebutuhan-mvp.md`, `docs/17-dokumen-keputusan-dan-penanggung-jawab.md`, dan `docs/20-audit-menyeluruh-2026-11-03.md`.
4. `docs/05-styleguide-ui.md`, `docs/design.md`, dan `stitch_markdown_document_analyzer/` sebagai konteks historis. Token warna visual lama boleh berubah untuk mengikuti referensi; makna status, privasi, dan aksesibilitas tetap dijaga.

Prompt lama di `docs/VenueConnect_UI_Implementation_Prompt.md` meminta penyalinan prototipe secara identik. Untuk pekerjaan ini, **kesetiaan piksel terhadap prototipe lama bukan target**. Pakai prototipe untuk memahami cakupan dan alur; nilai hasil dari kegunaan, konsistensi, kualitas visual, dan kesesuaian dengan aplikasi saat ini. Jika dokumen lama memuat kebijakan yang telah diputuskan kemudian, ikuti keputusan terbaru.

## Audit awal yang wajib dilakukan

Petakan semua route, layout bersama, komponen, dan state sebelum mengedit. Catat masalah dengan bukti singkat: lokasi kode/layer UI, dampak bagi pengguna, dan prioritas. Mulai dari masalah sistemik, lalu per layar. Periksa khususnya:

- `frontend/src/app/globals.css`: token warna ganda, nilai brand yang tidak sama dengan style guide, `body` 14 px sementara panduan menargetkan 16 px, serta animasi/efek global.
- Pemakaian kelas warna `emerald`/`slate`, radius, shadow, ukuran teks, dan button yang tersebar langsung pada halaman. Satukan lewat token dan komponen; jangan mengganti string secara membabi buta.
- Tiga shell navigasi: publik (`site-header.js`), pemohon (`(member)/layout.js`), dan operator (`(operator)/layout.js`). Periksa hierarki, label, state aktif, akses role, kepadatan, menu mobile, dan posisi notifikasi.
- Umpan balik ketika data memuat, kosong, gagal, sesi habis, akses ditolak, submit berhasil/gagal, slot berubah, tarif berubah, atau permintaan memerlukan revisi.
- Temuan aksesibilitas/copy pada `docs/20-audit-menyeluruh-2026-11-03.md`, termasuk ID field asisten yang berpotensi ganda, jargon teknis dalam pesan operator, CTA yang mengarah ke halaman keliru, dan kemungkinan tombol AI menutupi aksi di ponsel. Periksa ulang terhadap kode terkini sebelum menyatakan temuan masih berlaku.
- Foto gedung, logo, dan konten yang tampak seperti pernyataan resmi. Pastikan izin dan status validasinya tidak disiratkan oleh desain.

## Arah visual yang harus diterapkan

**Karakter:** arsitektural, editorial, lapang, modern, dan tepercaya. Referensi menampilkan foto kota yang memenuhi layar, sebuah laman putih besar di tengahnya, headline hitam berskala besar, pencarian berbentuk panel rendah di batas hero, deret kartu properti yang rapat, bidang panorama gelap, lalu informasi dalam grid yang tenang. Ambil **ritme dan komposisi itu** untuk VenueConnect, dengan gedung kampus sebagai subjek dan aksi pengajuan sebagai tujuan.

### Terjemahan gambar referensi ke produk

| Elemen yang terlihat pada referensi | Terjemahan VenueConnect |
| --- | --- |
| Panorama kota di belakang situs | Foto kampus/gedung yang memang diizinkan, memenuhi lebar area hero; gunakan focal point dan lapisan kontras agar judul terbaca |
| Laman putih berujung membulat di tengah foto | Shell publik dengan header putih ringkas dan area konten putih yang jelas; frame tetap terasa di desktop tanpa menyempitkan isi |
| Headline “Find Your Place…” di atas foto | Headline Bahasa Indonesia yang singkat, misalnya “Temukan ruang untuk kegiatan Anda”; subteks menjelaskan layanan tanpa klaim berlebihan |
| Search bar melayang di bawah hero | Pencarian gedung, tanggal rencana, dan kapasitas bila relevan; label terlihat, tombol pencarian dominan, hasil menuju `/gedung` |
| “Best offers now” dan empat kartu foto | “Jelajahi gedung” dengan foto gedung nyata, nama, lokasi/kapasitas/fasilitas yang valid, dan CTA detail; tanpa harga semu atau badge palsu |
| Banner panorama gelap “Select your format” | Panel “Pilih kebutuhan Anda” untuk peminjaman internal atau penyewaan umum; jelaskan perbedaan secara jujur dan arahkan ke alur yang tersedia |
| Daftar kota dalam kotak-kotak ringan | Jelajah berdasarkan gedung, fasilitas, atau kebutuhan acara yang benar-benar didukung data, bukan daftar lokasi/statistik rekaan |
| Blok “Why users choose us” dan angka besar | Penjelasan proses, transparansi status, jadwal, dan bantuan; angka hanya bila berasal dari data terverifikasi dan berguna |
| Mockup ponsel yang mengapit halaman | Bukti bahwa komposisi harus menjadi **layout mobile nyata**; jangan menaruh mockup ponsel dekoratif di halaman produk |

### Komposisi beranda yang dituju

1. **Header putih minimal** di dalam frame: identitas Polinela/VenueConnect, navigasi utama, bantuan, dan masuk/akun. Tinggi terasa ringkas, sekitar 64–72 px. Pilih satu CTA paling penting. Pada mobile gunakan menu yang jelas dan dapat dioperasikan keyboard.
2. **Hero fotografis** desktop sekitar 520–640 px, memanfaatkan foto kampus/gedung yang disetujui. Tempatkan headline besar di area langit/dinding/ruang negatif foto. Pakai scrim halus hanya bila perlu untuk kontras. Jika tidak ada foto panorama yang layak/diizinkan, susun foto gedung berlisensi yang ada sebagai komposisi rapi atau pakai bidang warna netral; jangan memakai foto New York dari referensi.
3. **Panel pencarian** secara visual bersinggungan dengan bagian bawah hero: putih solid, border lembut, shadow pendek. Label selalu di atas kontrol. Field dan CTA tidak terlalu kecil. Pertahankan nilai filter saat berpindah ke katalog.
4. **Bagian gedung** dimulai pada bidang putih dengan heading editorial dan deskripsi satu kalimat. Kartu memiliki rasio foto sama, informasi ringkas, dan satu aksi jelas. Desktop 3–4 kolom bila data dan lebar cukup, tablet 2, mobile 1. Jika gedung hanya sedikit, jangan membuat carousel yang terkesan punya banyak listing.
5. **Panel layanan gelap** berfoto arsitektur/suasana kampus: headline putih besar dan dua pilihan layanan yang benar-benar tersedia. Kontras dan keterbacaan harus kuat; hindari menaruh teks di bagian foto yang ramai.
6. **Bagian jelajah dan kepercayaan** menggunakan grid kotak ringan, foto sekunder yang terukur, headline besar, dan penjelasan alur. Jangan gunakan angka “500+” atau testimoni tanpa sumber.
7. **Footer** sederhana dengan identitas layanan, tautan proses/bantuan, dan kontak hanya bila resmi.

Beranda menjadi acuan kualitas visual untuk halaman lain. Pada katalog dan detail gedung, teruskan fotografi, headline, bidang putih, border tipis, dan tombol berbentuk pil. Pada wizard dan halaman operator, gunakan bahasa visual yang sama dengan kepadatan sesuai tugas; foto besar cukup di header/konteks, tidak perlu memenuhi tabel atau formulir. Dashboard dan antrean harus sangat terbaca, bukan dipaksa menjadi halaman pemasaran.

### Perilaku responsif dari komposisi tersebut

- Desktop lebar: frame putih maksimal sekitar 1280 px dengan margin foto/kanvas yang terlihat di sisi; hero dan konten tetap selaras pada satu grid.
- Tablet: frame melebar sesuai viewport, pencarian dapat menjadi dua baris, kartu dua kolom, navigasi masuk menu ringkas tanpa teks terpotong.
- Ponsel 360–430 px: hilangkan ilusi “situs di dalam situs”; header, hero, dan konten memenuhi lebar layar. Headline 30–36 px, pencarian menumpuk vertikal, kartu satu kolom, panel gelap memakai crop foto yang tidak menenggelamkan teks. Jangan membuat sticky CTA atau widget AI menutup panel pencarian dan kontrol formulir.
- Foto memakai `next/image` dan ukuran responsif; tentukan posisi crop per gambar jika perlu. Jaga tinggi media agar layout tidak meloncat saat gambar dimuat.

### Yang perlu dihindari

Jangan membangun clone real-estate: tidak ada listing apartemen, ikon hati/favorit tanpa fitur, tombol play tanpa video, metrik palsu, rating palsu, atau ilustrasi telepon hanya demi kemiripan. Hindari tumpukan glass effect, mesh gradient, glow, shadow besar, semua kartu mengambang, serta animasi yang tidak membantu tugas. Pertahankan satu keluarga ikon Lucide; ikon mendukung label, bukan menggantikannya. Foto gedung yang ada tetap harus dicek kelayakan dan izin publikasinya sebelum dipakai sebagai bukti resmi.

### Token awal

Pusatkan token semantik pada CSS/theme. Palet ini **rancangan sementara yang mengikuti referensi**: monokrom hangat untuk struktur, hijau Polinela sebagai identitas/aksi terarah, dan warna status terpisah. Sesuaikan jika panduan merek resmi diterima. Jangan memakai kelas `emerald`/`slate` acak sebagai sumber warna baru.

| Peran | Nilai awal | Penggunaan |
| --- | --- | --- |
| Ink | `#17191B` | Headline, teks utama, tombol pil gelap pada halaman publik |
| Ink lembut | `#3B4042` | Teks isi dan panel gelap |
| Teks sekunder | `#626A6C` | Keterangan yang tetap terbaca |
| Kanvas hangat | `#F4F5F2` | Latar luar frame dan bidang pendukung |
| Permukaan | `#FFFFFF` | Frame, kartu, form, dialog |
| Border | `#E1E5E1` | Pemisah halus dan kontrol |
| Brand utama | `#245C4D` | Identitas institusi, aksi utama di alur kerja, fokus |
| Brand dalam | `#173B32` | Panel kontekstual dan hover |
| Brand lembut | `#E8F2EE` | Pilihan aktif dan latar informasi |
| Foto gelap | `#1D252A` | Fallback/scrim panel panorama, bukan overlay semua foto |

Pada halaman publik, tombol pencarian gelap mengikuti referensi; pada alur transaksi dan operator, aksi utama dapat memakai hijau brand. Keduanya harus menjadi variant komponen yang terdokumentasi, bukan pengecualian halaman. Status memakai token **semantik terpisah**: menunggu `#FEF3C7/#854D0E`, diproses `#DBEAFE/#1E40AF`, disetujui `#DCFCE7/#166534`, ditolak `#FEE2E2/#991B1B`, selesai/batal `#E5E7EB/#374151`. Uji kontras pada komponen sebenarnya. Jangan pakai hijau brand untuk menyatakan booking sudah pasti sebelum status `CONFIRMED`.

### Tipografi, ruang, dan bentuk

- Gunakan sans-serif modern dengan bentuk bersih dan heading padat; Inter yang sudah tersedia dapat dipakai bila hasilnya mendekati referensi. Prioritaskan perbedaan ukuran dan bobot yang jelas, bukan menambah banyak jenis font. Body utama 16 px, teks pendukung sekurangnya 14 px; teks 12 px hanya untuk metadata yang tidak menentukan keputusan.
- Skala contoh: hero 52–68 px desktop/30–36 px mobile, H1 halaman dalam 36–44 px desktop/28–32 px mobile, H2 26–32 px, H3 18–22 px, body 16/24 px, label 14–16 px. Heading besar memakai tracking sedikit rapat dan panjang baris terkontrol. Pastikan struktur semantik tetap benar.
- Gunakan skala jarak 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Beri ruang lega antarseksi seperti referensi; ruang dalam form/operator dapat lebih padat. Konten maksimal sekitar 1280 px, gutter 16 px mobile dan 24–40 px desktop.
- Pilih radius berjenjang: field/kartu kecil 10–12 px, panel dan foto besar 18–24 px, tombol/pencarian berbentuk pil. Shadow pendek untuk panel pencarian dan overlay saja; kartu lain mengandalkan border.
- Target sentuh minimal 44 × 44 px; jangan mengorbankan ukuran kontrol untuk mengejar kepadatan.
- Motion 150–250 ms untuk perubahan state sederhana. Animasi tidak boleh menunda informasi penting dan wajib menghormati `prefers-reduced-motion`.

## Fondasi komponen yang harus dibenahi

Buat atau rapikan primitive bersama agar halaman tidak mendefinisikan ulang gaya dengan kelas panjang yang berbeda-beda. Pusatkan variant dan token, lalu migrasikan pemakaian secara bertahap.

| Komponen          | Standar perilaku                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button/link       | Hierarki primary, secondary, text, destructive; label konkret; loading/disabled/focus/hover/pressed; link navigasi tetap link                     |
| Input/form        | Label permanen, format dan satuan jelas, helper text, error dekat field, `aria-describedby`, state disabled/read-only                             |
| Card/panel        | Struktur judul, isi, metadata, aksi konsisten; seluruh kartu klik hanya bila semantik dan fokusnya jelas                                          |
| Badge/status      | Teks + ikon/penanda + warna; mapping terpusat untuk semua role                                                                                    |
| Alert/empty/error | Jelaskan apa yang terjadi dan tindakan yang masuk akal; bedakan belum ada data dari gagal memuat                                                  |
| Skeleton/loading  | Bentuk mendekati konten akhir, tanpa layout shift besar; jangan menampilkan data lama sebagai ketersediaan baru                                   |
| Dialog/drawer     | Judul, fokus awal, Escape, pengembalian fokus, scroll lock yang benar, konfirmasi tindakan berisiko                                               |
| Table/list        | Header/label jelas, filter dan sort yang berguna, kartu atau daftar adaptif di ponsel; tanpa tabel yang wajib digeser horizontal untuk tugas inti |
| Calendar          | Zona waktu WIB, legenda tekstual, navigasi bulan/rentang, detail tanggal terpilih, agenda mobile, privasi booking publik                          |
| Toast             | Untuk umpan balik singkat; kegagalan yang butuh tindakan juga tetap terlihat pada halaman                                                         |

## Peta halaman dan prioritas desain

Lakukan pekerjaan per alur lengkap. Route di bawah adalah inventaris awal; periksa route aktual sebelum mengubahnya.

### 1. Publik: menemukan tempat dan memahami layanan

- `/`: implementasikan komposisi tujuh bagian di atas secara utuh. Foto hero, tipografi, panel pencarian yang bersinggungan dengan hero, deret kartu gedung, dan panel panorama layanan harus membuat hubungan dengan referensi langsung terlihat. Gunakan janji layanan yang akurat, tiga langkah ringkas, serta jalan masuk ke jadwal dan prosedur.
- `/gedung`: lanjutkan ritme putih editorial. Header katalog memakai judul besar dan deskripsi singkat, lalu filter rapi dan grid foto konsisten. Tampilkan jumlah hasil, filter yang mudah dibersihkan, kapasitas/fasilitas hanya bila tersedia dan valid, serta empty/error state yang berbeda. Jangan memakai elemen “best offers” atau harga jika data tarif belum sah.
- `/gedung/[slug]`: gunakan galeri/hero foto yang kuat dan detail dalam grid konten + panel aksi yang mudah ditemukan. Tampilkan identitas gedung, kapasitas/fasilitas, tarif/syarat yang bersumber dari data, kalender atau jalan ke jadwal, dan CTA pengajuan yang tepat. Nilai belum resmi diberi keterangan jujur.
- `/jadwal`: gunakan header halaman yang satu keluarga dengan katalog, lalu berikan kalender ruang yang cukup. Pemilihan gedung/rentang, status umum tanpa identitas pemesan, WIB terlihat, detail tanggal/slot yang bisa dibaca di ponsel, dan pesan saat data belum tersedia atau gagal dimuat. Kejelasan waktu lebih penting daripada ornamen foto.
- `/bantuan`: susun FAQ/prosedur dalam tipografi editorial dan panel putih tenang; asisten menjadi alat pendukung. Prosedur harus dapat digunakan tanpa AI. Pastikan panel inline dan widget global tidak berbenturan pada label/fokus/ID.

### 2. Akun dan pemohon: mengajukan lalu memantau

- `/masuk`, `/daftar`, `/lupa-kata-sandi`, `/atur-ulang-kata-sandi`: pertahankan bidang putih, heading hitam besar, dan foto/aksen arsitektur yang terukur; form tetap paling menonjol. Dukung email/kata sandi sesuai implementasi produksi, verifikasi email, validasi, pemulihan, sesi habis, dan jalur kembali. Pendaftaran publik tidak menawarkan pemilihan role petugas.
- `/pinjam/[slug]` dan `/pengajuan/baru`: wizard sebagai rangkaian panel editorial yang rapi, dengan stepper jelas dan ringkasan gedung berfoto kecil pada tempat yang relevan. Progres terlihat, input mudah dipahami, pilihan gedung/waktu/fasilitas tidak hilang, quote/tarif terikat ke pilihan nyata, ringkasan sebelum kirim, dan konflik slot/tarif yang bisa dipulihkan tanpa menghapus data lain. Sesuaikan kategori pemohon dan dokumen dengan keputusan produk terkini.
- `/dashboard`, `/akun/pengajuan`, `/dashboard/[id]`, `/akun/pengajuan/[id]`, `/akun/pengajuan/[id]/konfirmasi`, `/akun/profil`, `/notifikasi`: gunakan heading besar, ruang yang teratur, kartu putih tipis, dan status yang dominan secara informasi. Ringkasan aktif, riwayat, timeline, catatan revisi/penolakan, pembayaran hanya bila relevan, tindakan berikutnya, dan pengaturan profil harus mudah ditemukan. Hilangkan duplikasi informasi yang memaksa pengguna berpindah halaman tanpa alasan.

### 3. Operator: menuntaskan pekerjaan

- `/admin`, `/admin/review`, `/persetujuan`: bawa warna ink, putih, border halus, heading tegas, dan ritme jarak dari referensi ke antarmuka kerja yang lebih padat. Ringkasan tugas, antrean dapat dipindai, filter bermakna, konteks role dan gedung, serta detail review yang memisahkan fakta pengajuan dari keputusan. Aksi sesuai assignment dan butuh konfirmasi ketika berdampak besar.
- `/admin/gedung`, `/admin/penugasan`, `/admin/pembayaran`, `/admin/handover`, `/admin/pengajuan/[id]`: pola form/tabel/empty/loading/error yang sama; pakai foto hanya untuk membantu mengenali gedung, bukan sebagai dekorasi setiap panel. Hak akses dan scope gedung terlihat lewat konteks UI, sementara kontrol akses tetap ditegakkan backend. Pembayaran menampilkan bukti, tenggat, dan status verifikasi hanya bila data tersedia. Serah-terima memudahkan pencatatan yang benar di lapangan.
- Di ponsel, jadikan daftar dan aksi operator dapat dipakai tanpa sidebar yang memakan layar atau tabel yang menyembunyikan kolom penentu keputusan.

## Aturan konten, status, dan data

- Semua copy UI memakai Bahasa Indonesia yang ringkas, konkret, dan konsisten. Tulis “Kirim pengajuan”, “Periksa jadwal”, “Minta perbaikan”, dan sejenisnya sesuai aksi nyata; jangan memakai jargon konfigurasi, env, ID teknis, atau nama role internal pada pesan pengguna.
- Status `AWAITING_PAYMENT` ditulis **“Disetujui, menunggu pembayaran”** dan belum sama dengan `CONFIRMED`. Status `CONFIRMED` adalah slot yang benar-benar terkonfirmasi. Untuk revisi/penolakan, tampilkan alasan yang boleh dibagikan dan langkah berikutnya.
- Tampilkan tanggal dan waktu kegiatan dengan zona **WIB / Asia/Jakarta** secara konsisten. Jelaskan rentang mulai–selesai, termasuk kasus lintas hari.
- Kalender publik hanya menampilkan ketersediaan/status umum, tidak membeberkan identitas pemohon, kontak, dokumen, atau nama kegiatan.
- Jangan mengisi tarif, rekening, QR, tenggat, kapasitas, fasilitas, izin foto, jam operasional, SLA, refund, atau kontak dengan nilai rekaan. Bila data belum disahkan atau tidak tersedia, gunakan state yang jelas dan jangan menyamarkannya sebagai nilai nol atau “tersedia”.
- AI tidak menyetujui, membatalkan, mengubah booking, atau memverifikasi pembayaran. Saat AI gagal, katalog, jadwal, dan bantuan tetap dapat digunakan.
- Jika pengguna tidak berwenang, tampilkan penjelasan singkat dan jalan kembali yang aman. UI tidak boleh memperlihatkan data privat sekejap sebelum redirect atau saat loading.

## Responsif dan aksesibilitas

Rancang dari lebar 375 px, lalu verifikasi 768, 1024, dan 1440 px. Periksa juga zoom 200%, teks panjang, landscape, dan keyboard. Layar ponsel harus memiliki CTA yang terlihat tanpa menutup field, kalender, atau dialog; widget AI tidak boleh menimpa aksi utama. Operator dan pemohon tetap dapat menyelesaikan tugas inti tanpa hover.

Gunakan landmark dan heading berurutan, label kontrol yang unik, focus ring yang jelas, urutan Tab logis, informasi status yang tidak bergantung pada warna, error yang terhubung ke field, serta pengumuman perubahan penting bila perlu. Pastikan kontras memenuhi target **WCAG AA** yang sudah ditetapkan di style guide. Uji komponen aktual, bukan hanya palet token. Dukung preferensi reduced motion.

## Urutan eksekusi

1. **Inventaris dan audit:** peta route/komponen/state, screenshot baseline desktop dan mobile, daftar masalah dengan prioritas dan sumber bukti.
2. **Fondasi:** turunkan token dan komposisi dari gambar referensi, lalu selaraskan tipografi, spacing, radius, elevasi, ikon, dan primitive. Buat contoh penggunaan serta state komponen yang jelas di kode atau dokumentasi ringkas.
3. **Shell dan navigasi:** satukan bahasa visual header publik, portal pemohon, dan operator; rapikan menu mobile, breadcrumb, posisi CTA, notifikasi, serta konteks role.
4. **Beranda dan alur publik:** wujudkan komposisi referensi pada beranda terlebih dahulu, periksa di desktop dan ponsel, lalu teruskan ke katalog, detail, jadwal, dan bantuan.
5. **Alur pemohon:** selesaikan satu perjalanan dari mencari gedung sampai melihat status pengajuan, termasuk state gagal, kosong, dan konflik.
6. **Alur operator:** rapikan antrean, detail, form master, pembayaran, penugasan, dan serah-terima sesuai hak akses.
7. **Polish akhir:** copy, alignment, jarak, state interaksi, gambar, motion, performa, dan detail responsif.
8. **Verifikasi:** jalankan lint/build/tes yang relevan dan pemeriksaan browser pada layar serta state utama. Uji dengan data/akun yang memang tersedia; jangan mengubah role atau membuat kebijakan palsu demi screenshot.

Jika masalah fungsional yang menghambat UI ditemukan saat implementasi (misalnya filter tidak bekerja atau state error menyesatkan), perbaiki di scope yang relevan dan jelaskan perubahan tersebut. Jangan melakukan migrasi atau mengubah kontrak backend tanpa alasan yang dibuktikan oleh alur.

## Kriteria penerimaan

- Beranda desktop menunjukkan lima ciri referensi yang dapat dikenali: **hero foto arsitektur, frame putih, headline besar, panel pencarian di batas hero, dan deret kartu berfoto**. Panel layanan panorama dan bagian editorial melengkapi alurnya.
- Beranda mobile menerjemahkan komposisi yang sama menjadi layout satu kolom yang benar-benar dapat dipakai, bukan gambar atau mockup ponsel.
- Katalog, detail, akun, dan operator terasa sebagai keluarga visual yang sama; setiap konteks tetap mengutamakan tugasnya.
- Semua route di atas memakai token dan komponen bersama; nilai visual mentah yang tersisa punya alasan yang jelas.
- Tidak ada hierarki yang kacau: tiap halaman punya satu tujuan dan aksi utama yang mudah ditemukan.
- Semua form dan aksi penting memiliki loading, sukses, gagal, disabled, dan pemulihan yang sesuai.
- Tidak ada overflow horizontal dokumen pada viewport utama; tabel operator memiliki alternatif mobile yang benar-benar berguna.
- Kalender dan tarif tidak menyatakan ketersediaan atau nilai yang tidak dibuktikan oleh data terbaru.
- Status booking, zona waktu, privasi, dan role tidak berubah makna akibat perubahan visual.
- Navigasi keyboard, fokus, label, kontras, zoom, dan reduced motion diperiksa pada alur utama.
- `npm run lint` dan `npm run build` pada `frontend/` lulus; tes terkait yang sudah ada tetap lulus.
- Hasil akhir disertai ringkasan perubahan per alur, daftar route yang diperiksa, screenshot sebelum/sesudah pada 375 px dan desktop untuk beranda, katalog, detail gedung, wizard, dashboard pemohon, dan satu layar operator; hasil pemeriksaan; serta batasan yang memang belum bisa diuji. Bandingkan hasil dengan elemen referensi yang dipetakan di atas, bukan kemiripan piksel.

**Selesaikan pekerjaan sampai kriteria di atas terpenuhi.** Jangan menyatakan seluruh UI “selesai” hanya karena beranda atau satu role sudah dipoles.

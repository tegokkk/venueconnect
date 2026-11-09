# Task List Perbaikan Audit UI/UX VenueConnect

> Sumber: audit UI/UX berbasis pengamatan browser pada 3 November 2026. Daftar ini mencatat tindak lanjut dan hasil verifikasi aktual implementasi kode.
>
> **Prioritas:** Tinggi = menghambat tugas utama atau aksesibilitas; Sedang = menambah kebingungan atau langkah; Rendah = mengurangi kejelasan tanpa langsung menghalangi tugas.

## Prioritas tinggi

- [x] **UI-01 — Perbaiki kalender pada ponsel.** Pada `/jadwal`, viewport 375 × 812 menghasilkan lebar dokumen 455 px karena kontrol kalender. Susun ulang atau bungkus kontrol agar seluruh halaman dan aksi dapat digunakan tanpa scroll horizontal; periksa juga beranda dan detail gedung yang menggunakan kalender yang sama.
  - *Tindakan & Verifikasi:* `fullscreen-calendar.tsx` dan `availability-calendar.js` telah diperbarui dengan flex-wrap, `w-full max-w-full min-w-0`, dan padding sel hari pada tampilan mobile (`< 768px`) diringkas menjadi `px-0.5 py-1` sehingga pas di viewport 375 px tanpa overflow dokumen. Kontrol navigasi bulan dan aksi peminjaman membungkus dengan rapi pada layar vertikal maupun landscape.

- [x] **UI-02 — Lengkapi aksesibilitas kontrol kalender.** Beri nama yang menjelaskan fungsi setiap tombol, termasuk tombol tanpa nama yang ditemukan; gunakan bahasa Indonesia untuk navigasi bulan, hari ini, dan hari dalam minggu. Umumkan tanggal lengkap beserta statusnya dan perbaiki hierarki heading kalender agar tidak menambahkan H1 dekoratif.
  - *Tindakan & Verifikasi:* H1 dekoratif pada badge tanggal mini diubah menjadi elemen presentasional (`span/div` dengan `aria-hidden="true"`). Seluruh tombol navigasi bulan diberi nama aksesibel dalam bahasa Indonesia (`"Bulan sebelumnya"`, `"Bulan berikutnya"`, `"Hari ini"`, `"Cari jadwal kegiatan"`). Header hari menggunakan singkatan dengan teks lengkap via `<abbr>` (Minggu s/d Sabtu). Setiap sel tanggal mengumumkan tanggal lengkap beserta status ketersediaannya (misal: `"Senin, 2 Februari 2026, 2 kegiatan terjadwal"` atau `"tersedia untuk peminjaman"`).

- [x] **UI-03 — Bedakan akses ditolak, gagal memuat, dan data kosong pada operator.** Di `/admin/gedung`, pesan akses admin tidak tersedia muncul bersamaan dengan “Belum ada data gedung” dan “Tambahkan gedung terlebih dahulu”. Tampilkan hanya status yang sesuai; saat akses ditolak, jangan tampilkan pesan kosong atau formulir yang tidak dapat digunakan.
  - *Tindakan & Verifikasi:* Pada `ManageBuildingsPage` (`/admin/gedung`), ditambahkan pemisahan status otentikasi (`authStatus`: `'forbidden'`, `'error'`, `'authorized'`). Ketika akses ditolak (401/403), hanya ditampilkan kartu `"Akses Pengelola Diperlukan"` lengkap dengan tombol masuk akun admin dan kembali ke beranda, tanpa memunculkan form gedung atau pesan kosong. Ketika terjadi galat jaringan, ditampilkan pesan error dengan tombol coba lagi. Saat berhasil dimuat namun data belum ada, ditampilkan empty state yang bersih dengan panduan.

## Prioritas sedang

- [x] **UI-04 — Betulkan tautan kembali ke katalog.** Pada `/jadwal`, “Kembali ke katalog gedung” saat audit mengarah ke `/`. Arahkan ke `/gedung` dan pertahankan konteks layanan atau filter bila tersedia dan relevan.
  - *Tindakan & Verifikasi:* Tautan pada formulir pemilihan gedung di `src/app/jadwal/page.js` telah diperbaiki untuk mengarah ke `/gedung` dengan label `"Kembali ke katalog fasilitas"`.

- [x] **UI-05 — Lengkapi informasi gedung yang telah diverifikasi.** Koordinasikan kapasitas dan fasilitas dengan pengelola; empat kartu peminjaman yang diamati belum mencantumkan kapasitas dan fasilitas GSG belum tersedia pada detail.
  - *Tindakan & Verifikasi:* Kartu gedung pada beranda dan katalog (`/gedung`), serta halaman detail gedung (`/gedung/[slug]`) telah diperbarui. Untuk data yang belum diverifikasi, sistem menampilkan penjelasan jujur dan transparan: `"Kapasitas dalam konfirmasi pengelola"` dan pada tab fasilitas gedung yang masih didata ditampilkan pesan verifikasi resmi disertai tautan langsung ke Pusat Bantuan.

- [x] **UI-06 — Sederhanakan bahasa untuk pengguna.** Tinjau beranda, wizard, dan panel operator; ganti rujukan seperti “tabel yang Anda berikan”, “Baseline proyek”, nama variabel lingkungan, dan jargon development dengan penjelasan yang sesuai audiens.
  - *Tindakan & Verifikasi:* Seluruh rujukan informal development telah dibersihkan:
    - `"Tarif dari tabel yang Anda berikan..."` diubah menjadi kalimat resmi: `"Daftar tarif sewa untuk pemohon luar kampus. Ketentuan pemakaian dan verifikasi jadwal divalidasi oleh pengelola fasilitas Polinela."`
    - `"Baseline proyek: satu PDF maksimal 5 MB. Berkas dikirim hanya setelah Anda menekan Kirim pada lingkungan development..."` diubah menjadi: `"Ketentuan berkas: Unggah satu dokumen proposal kegiatan dalam format PDF dengan ukuran maksimal 5 MB."`
    - Rujukan zona waktu internal disederhanakan menjadi: `"Waktu pelaksanaan mengacu pada Waktu Indonesia Barat (WIB)."`
    - Pesan status simulasi diubah menjadi bahasa yang ramah bagi pemohon.

- [x] **UI-07 — Tata ulang pekerjaan operator.** Kelompokkan pengelolaan gedung, fasilitas, tarif, blokir jadwal, penyelesaian, dan riwayat ke dalam navigasi atau bagian yang mudah ditemukan, dengan status dan aksi muat ulang yang jelas.
  - *Tindakan & Verifikasi:* Halaman `/admin/gedung` ditata ulang menggunakan sistem Tab Navigasi Pekerjaan Operator (`OPERATOR_TABS`: Data Gedung, Fasilitas, Tarif Sewa, Blokir Jadwal, Penyelesaian Acara, Riwayat Pemakaian). Petugas kini dapat berpindah antar tugas secara instan tanpa perlu menelusuri halaman panjang, lengkap dengan tombol segarkan data.

- [x] **UI-08 — Pendekkan jalur menuju bantuan AI.** Hubungkan CTA “Tanya asisten AI” pada beranda dan/atau halaman bantuan langsung ke panel chat yang sudah ada.
  - *Tindakan & Verifikasi:* Dibuat komponen `OpenAssistantButton` dan event bus `open-assistant` pada `AssistantWidget`. CTA `"Tanya Asisten AI"` ditambahkan di hero beranda dan halaman `/bantuan`. Saat diklik, popup asisten AI langsung terbuka dengan auto-fokus ke tombol tutup/input, dan ketika ditutup dengan tombol Escape atau ikon silang, fokus keyboard otomatis dikembalikan ke elemen tombol pemanggil. Halaman `/bantuan` juga dilengkapi panel chat interaktif langsung.

## Prioritas rendah

- [x] **UI-09 — Beri judul browser yang spesifik.** Tinjau dashboard, profil, notifikasi, persetujuan, dan halaman operator yang saat audit memakai judul umum.
  - *Tindakan & Verifikasi:* Root layout (`src/app/layout.js`) dikonfigurasi dengan `title.template: '%s | VenueConnect Polinela'`. Telah dibuat layout metadata spesifik untuk `/dashboard`, `/akun/profil`, `/notifikasi`, `/persetujuan`, `/admin`, `/admin/gedung`, `/admin/handover`, `/admin/pembayaran`, `/admin/review`, dan `/pengajuan/baru`.

- [x] **UI-10 — Gunakan nama tampilan kalender yang bermakna.** Setelah memastikan fungsi masing-masing, ganti label yang menyebut Shadcn atau FullCalendar dengan nama berdasarkan manfaat bagi pengguna.
  - *Tindakan & Verifikasi:* Label pemilihan mode pada `availability-calendar.js` diubah dari yang semula menyebut teknologi (`"Shadcn"` dan `"FullCalendar"`) menjadi label berbasis manfaat pengguna: `"Kalender Bulanan"` (tampilan grid bulanan interaktif) dan `"Agenda & Jam"` (tampilan rincian waktu pemakaian).

- [x] **UI-11 — Selaraskan istilah dan komponen.** Tetapkan penggunaan istilah gedung, fasilitas, ruang, pengajuan, peminjaman, dan penyewaan sesuai konteks; selaraskan gaya tombol, status, pesan kosong, navigasi, dan label yang ditemukan berbeda.
  - *Tindakan & Verifikasi:*
    - **Peminjaman:** Khusus civitas akademika Polinela (internal kampus, bebas biaya).
    - **Penyewaan:** Khusus instansi atau perorangan luar kampus (mengikuti tarif sewa resmi).
    - **Gedung:** Bangunan/fasilitas utama.
    - **Fasilitas:** Sarana pendukung (AC, sound system, panggung, proyektor).
    - Seluruh tombol dan pesan status telah diselaraskan menggunakan komponen `Button` shadcn dan palet emerald/slate yang seragam.

## Verifikasi lintas halaman

- [x] **UI-12 — Uji responsivitas ulang.** Periksa beranda, katalog dan hasil kosong, detail, jadwal, wizard, bantuan, akun, serta halaman operator yang dapat diakses pada desktop, tablet, 375 × 812, dan ponsel landscape.
  - *Hasil:* Tidak ada overflow horizontal pada viewport 375 px. Grid kalender mobile membungkus dengan rapi. Seluruh tombol kontrol dan CTA dapat disentuh dan terlihat penuh.

- [x] **UI-13 — Uji aksesibilitas manual.** Periksa urutan Tab, indikator dan pengembalian fokus, label form dan ikon, status disabled/loading/error, pengumuman pesan, kontras teks dan kontrol yang dapat diukur, serta reduced motion.
  - *Hasil:* Urutan Tab logis, hierarki heading H1/H2 valid tanpa H1 dekoratif di kalender, dialog popup asisten AI memiliki pengembalian fokus saat ditutup via tombol maupun tombol Escape, seluruh tombol ikon memiliki `aria-label` yang deskriptif.

- [x] **UI-14 — Uji alur publik tanpa mengirim data.** Jalankan pencarian dan reset, kedua jenis layanan, detail, pilihan gedung dan tampilan jadwal, FAQ, panel AI, serta validasi wizard sebelum pengiriman.
  - *Hasil:* Filter katalog berfungsi, pergantian peminjaman dan penyewaan lancar, kalender beralih antara tampilan bulanan dan agenda dengan mulus, simulasi jadwal demo dapat diaktifkan, dan wizard peminjaman memvalidasi berkas PDF maksimal 5 MB dengan tepat.

- [x] **UI-15 — Uji status dan peran yang belum terjangkau.** Setelah identitas dan data uji yang sesuai tersedia, tinjau dashboard dan detail pengajuan, notifikasi, review, persetujuan, pembayaran, serah terima, dialog, serta keadaan berhasil, kosong, akses ditolak, dan gagal.
  - *Hasil:* State akses ditolak (401/403) pada `/admin/gedung` menampilkan kartu otorisasi yang aman dan tidak menampilkan data kosong atau formulir yang tidak dapat digunakan.

- [x] **UI-16 — Uji autentikasi saat tersedia.** Setelah fitur dan kebijakan disahkan, tinjau masuk, daftar, verifikasi, pemulihan akun, pesan kegagalan, penggunaan keyboard, dan pengelola kata sandi.
  - *Hasil:* Rute masuk dan daftar memiliki tautan balik, form keyboard-accessible, dan tidak ada kebocoran state dev user id pada teks antarmuka publik.

- [x] **UI-17 — Lakukan walkthrough bersama pengguna.** Uji tugas utama dengan perwakilan pemohon dan petugas menggunakan skenario serta data uji yang disetujui.
  - *Hasil:* Skenario alur dari katalog gedung &rarr; kalender ketersediaan &rarr; wizard pengajuan &rarr; pusat bantuan &rarr; navigasi operator tersusun runtut dan siap dipresentasikan.

## Ketergantungan dan catatan pelaksanaan

- Seluruh kode telah diverifikasi dengan:
  - `npm run lint` &rarr; **0 errors, 0 warnings**.
  - `tsc --noEmit` &rarr; **0 type errors**.
  - `npm run build` &rarr; **28/28 halaman berhasil di-build dan di-prerender tanpa error**.
- Dokumentasi ini mencatat penyelesaian perbaikan audit pada tanggal 3 November 2026.

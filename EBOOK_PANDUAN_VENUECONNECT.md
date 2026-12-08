# E-Book Panduan Penggunaan & Alur Kerja — VenueConnect Polinela

**Sistem Informasi Reservasi, Peminjaman Internal, dan Penyewaan Fasilitas & Gedung Politeknik Negeri Lampung**  
**Alamat Layanan Online:** `https://veneuconnect.web.id`  
**Zona Waktu Operasional:** Waktu Indonesia Barat (WIB / `Asia/Jakarta`)

---

## Daftar Isi

- [Bab 1 — Pengenalan Sistem & Konsep Layanan](#bab-1--pengenalan-sistem--konsep-layanan)
- [Bab 2 — Daftar Peran, Kategori Akun, & Akun Pengujian](#bab-2--daftar-peran-kategori-akun--akun-pengujian)
- [Bab 3 — Panduan Pengunjung Publik (Tanpa Login)](#bab-3--panduan-pengunjung-publik-tanpa-login)
- [Bab 4 — Pendaftaran Akun Baru & Verifikasi Identitas](#bab-4--pendaftaran-akun-baru--verifikasi-identitas)
- [Bab 5 — Panduan Pemohon: Alur Pengajuan 3 Kategori](#bab-5--panduan-pemohon-alur-pengajuan-3-kategori)
  - [5.1 Jalur Mahasiswa (`MAHASISWA`)](#51-jalur-mahasiswa-mahasiswa)
  - [5.2 Jalur Dosen & Teknisi (`DOSEN_PEGAWAI`)](#52-jalur-dosen--teknisi-dosen_pegawai)
  - [5.3 Jalur Masyarakat Umum (`UMUM`)](#53-jalur-masyarakat-umum-umum)
- [Bab 6 — Panduan Pengelola & Operator (Per Role)](#bab-6--panduan-pengelola--operator-per-role)
  - [6.1 Pengelola Rumah Tangga (`ADMIN`)](#61-pengelola-rumah-tangga-admin)
  - [6.2 Pemberi Persetujuan (`APPROVER`)](#62-pemberi-persetujuan-approver)
  - [6.3 Badan Layanan Umum / BLU (`PAYMENT_VERIFIER`)](#63-badan-layanan-umum--blu-payment_verifier)
  - [6.4 Penjaga Gedung (`BUILDING_OFFICER`)](#64-penjaga-gedung-building_officer)
- [Bab 7 — Kamus Status Pengajuan & Diagram Alur Lengkap](#bab-7--kamus-status-pengajuan--diagram-alur-lengkap)
- [Bab 8 — Daftar Gedung, Ketentuan Demo Rekening BCA, & Troubleshooting](#bab-8--daftar-gedung-ketentuan-demo-rekening-bca--troubleshooting)

---

## Bab 1 — Pengenalan Sistem & Konsep Layanan

**VenueConnect Polinela** adalah portal terpadu untuk mencari ketersediaan ruang/gedung, mengajukan peminjaman internal kampus, serta mengajukan penyewaan eksternal di **Politeknik Negeri Lampung**.

Sistem membedakan secara tegas antara dua jenis layanan:

1. **Peminjaman Internal (`INTERNAL`)** — Diperuntukkan bagi **Sivitas Akademika Polinela** (Mahasiswa, Dosen, dan Teknisi/Pegawai). Layanan ini **bebas biaya** (tanpa tagihan sewa BLU) dan hanya dapat memilih gedung yang mengaktifkan layanan peminjaman internal.
2. **Penyewaan Umum (`RENTAL`)** — Diperuntukkan bagi **Masyarakat Umum / Instansi Eksternal** (`UMUM`). Layanan ini mengikuti **tarif sewa resmi BLU** yang berlaku pada gedung penyewaan umum, disertai alur penerbitan tagihan, pengunggahan bukti transfer, dan verifikasi pembayaran oleh petugas BLU.

### Prinsip Teknis Penting
- **Anti-Bentrok Jadwal:** Database menggunakan constraint eksklusi jadwal sehingga dua pengajuan aktif (`AWAITING_PAYMENT` dan `CONFIRMED`) tidak dapat menempati gedung dan rentang waktu yang saling bertabrakan.
- **Semua Waktu dalam WIB:** Seluruh tanggal dan jam mulai/selesai acara mengacu pada **Waktu Indonesia Barat (WIB)**.
- **Privasi Berkas:** Proposal kegiatan (PDF), berkas identitas (KTM/kartu pegawai/KTP), dan bukti transfer pembayaran disimpan secara privat di server dan hanya dapat diunduh oleh pemohon pemilik pengajuan serta petugas berwenang.

---

## Bab 2 — Daftar Peran, Kategori Akun, & Akun Pengujian

### 2.1 Kategori Pemohon (`MEMBER`)

| Kategori | Kode Kategori | Layanan Utama | Syarat Berkas Pengajuan | Pembayaran |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa** | `MAHASISWA` | Peminjaman internal kegiatan kemahasiswaan | **Wajib** unggah 1 proposal/surat permohonan `.PDF` (maks. 5 MB) | Gratis |
| **Dosen & Teknisi** | `DOSEN_PEGAWAI` | Peminjaman internal kegiatan akademik/tridharma/unit kerja | Tidak wajib proposal PDF | Gratis |
| **Masyarakat Umum** | `UMUM` | Penyewaan gedung eksternal berbayar tarif BLU | Tidak wajib proposal PDF (wajib konfirmasi tarif) | Berbayar (Transfer & Verifikasi BLU) |

### 2.2 Peran Pengelola & Operator

| Peran | Kode Role | Unit / Tanggung Jawab | Halaman Utama |
| :--- | :--- | :--- | :--- |
| **Pengelola Rumah Tangga** | `ADMIN` | Pemeriksaan awal berkas & jadwal, revisi/setujui mahasiswa, teruskan dosen/umum ke Approver, kelola master gedung/akun, penutupan kegiatan (`COMPLETED`) | `/admin` |
| **Pemberi Persetujuan** | `APPROVER` | Memutus persetujuan akhir untuk pengajuan Dosen/Teknisi (`CONFIRMED`) dan Masyarakat Umum (`AWAITING_PAYMENT` + batas bayar) | `/persetujuan` |
| **Badan Layanan Umum (BLU)** | `PAYMENT_VERIFIER` | Memeriksa referensi & bukti bayar sewa umum, memverifikasi/menolak pembayaran, serta mengelola tarif sewa luar kampus | `/admin/pembayaran` & `/admin/gedung` |
| **Penjaga Gedung** | `BUILDING_OFFICER` | Mencatat serah kunci (Check-in) dan pengembalian kunci (Check-out) beserta kondisi ruangan | `/admin/handover` & `/admin/jadwal` |

### 2.3 Akun Resmi Pengujian / Demonstrasi

> Sumber: [AKUN_LOGIN_VENUECONNECT.md](file:///d:/PEOJECTTTTTTT/PUM/AKUN_LOGIN_VENUECONNECT.md)

| Peran / Kategori | Email | Kata Sandi | Keterangan |
| :--- | :--- | :--- | :--- |
| **Pengelola (`ADMIN` + `APPROVER`)** | `admin@polinela.ac.id` | `AdminPolinela2026!` | Memegang peran ganda `ADMIN` dan `APPROVER` |
| **BLU (`PAYMENT_VERIFIER`)** | `blu@polinela.ac.id` | `BluPolinela2026!` | Verifikator pembayaran & pengelola tarif |
| **Penjaga Gedung (`BUILDING_OFFICER`)** | `penjaga@polinela.ac.id` | `PenjagaPolinela2026!` | Serah-terima & pengembalian kunci gedung |
| **Pemohon Mahasiswa** | `mahasiswa@students.polinela.ac.id` | `Mahasiswa2026!` | Peminjaman internal mahasiswa |
| **Pemohon Dosen & Teknisi** | `sivitas@polinela.ac.id` | `SivitasPolinela2026!` | Peminjaman internal dosen/pegawai |
| **Pemohon Masyarakat Umum** | `umum@gmail.com` | `UmumPolinela2026!` | Penyewaan umum berbayar |

---

## Bab 3 — Panduan Pengunjung Publik (Tanpa Login)

Sebelum masuk atau mendaftar, siapa saja dapat menelusuri informasi publik pada situs:

1. **Beranda (`/`):** Pencarian cepat gedung, ringkasan layanan peminjaman vs penyewaan, dan akses cepat ke katalog.
2. **Katalog Gedung (`/gedung` & `/gedung/[slug]`):** Melihat daftar 15 gedung/ruang, kapasitas, lokasi, fasilitas, tarif sewa umum (bila dibuka untuk umum), dan syarat pemakaian.
3. **Kalender Jadwal (`/jadwal`):** Memeriksa ketersediaan tanggal & jam kegiatan (tampilan **Kalender Bulanan** dan **Agenda & Jam** dalam WIB).
4. **Prosedur Layanan (`/prosedur`):** Membaca alur pengajuan untuk tiap kategori pemohon.
5. **Pusat Bantuan & Asisten AI (`/bantuan`):** Membaca FAQ serta bertanya langsung melalui panel Asisten AI terkait informasi gedung dan prosedur.

---

## Bab 4 — Pendaftaran Akun Baru & Verifikasi Identitas

Pengguna baru mendaftar melalui halaman **`/daftar`**:

### 4.1 Ketentuan Pendaftaran
1. Isi **Nama Lengkap** (2–100 karakter).
2. Isi **Alamat Email `@gmail.com`** (wajib menggunakan domain `@gmail.com`).
3. Isi **Nomor WhatsApp aktif** yang valid (akan dinormalisasi otomatis).
4. Pilih **Kategori Pendaftar**:
   - `MAHASISWA` — unggah KTM (`PDF`, `JPG`, atau `PNG`, maks. 5 MB).
   - `DOSEN_PEGAWAI` — unggah Kartu Pegawai/identitas sivitas (`PDF`, `JPG`, atau `PNG`, maks. 5 MB).
   - `UMUM` — unggah KTP/identitas resmi (`PDF`, `JPG`, atau `PNG`, maks. 5 MB).
5. Isi **Kata Sandi** minimal **12 karakter** (maks. 128 karakter).

### 4.2 Verifikasi Email & Persetujuan Identitas
1. Setelah mendaftar, sistem mengirim **tautan verifikasi ke email Gmail pendaftar** (melalui SMTP Gmail yang telah dikonfigurasi). Klik tautan tersebut agar email berstatus terverifikasi.
2. **Perilaku Kategori Setelah Daftar:**
   - **Pendaftar `UMUM`:** Setelah email terverifikasi, akun langsung dapat login di `/masuk` dan mengajukan penyewaan umum (admin juga dapat memeriksa berkas identitasnya di `/admin/verifikasi-akun`).
   - **Pendaftar `MAHASISWA` atau `DOSEN_PEGAWAI`:** Akun baru tercatat sebagai `UMUM` terlebih dahulu sampai **Admin Rumah Tangga** menyetujui berkas KTM/kartu pegawainya di menu **Verifikasi Akun** (`/admin/verifikasi-akun`) atau **Penugasan & Akun** (`/admin/penugasan`). Setelah disetujui, pengguna wajib **keluar dan masuk kembali** agar akses peminjaman internal aktif.

---

## Bab 5 — Panduan Pemohon: Alur Pengajuan 3 Kategori

Seluruh pemohon masuk lewat `/masuk`, lalu menggunakan menu sidebar pemohon:
- **Dashboard** (`/dashboard`) — ringkasan status & daftar pengajuan saya
- **Ajukan Peminjaman / Ajukan Penyewaan** (`/dashboard/ajukan`) — formulir pengajuan 3 langkah
- **Notifikasi** (`/notifikasi`) — pembaruan status pengajuan
- **Profil & Identitas** (`/akun/profil`) — perbarui kontak & status identitas

### Langkah Umum di Formulir `/dashboard/ajukan`
1. **Langkah 1 — Pilih Gedung atau Ruangan:** Sistem otomatis menyaring gedung sesuai kategori akun Anda (`internalLoanEnabled` untuk sivitas; `publicRentalEnabled` untuk umum).
2. **Langkah 2 — Isi Data Kegiatan, Jadwal & Berkas:**
   - Isi **Nomor WhatsApp**, **Nama Acara/Kegiatan**, **Deskripsi**, **Waktu Mulai (WIB)**, **Waktu Selesai (WIB)**, **Perkiraan Jumlah Peserta**, dan centang fasilitas ruang yang dibutuhkan.
   - Sistem mengecek ketersediaan slot secara otomatis (`Slot jadwal kosong dan siap diajukan`).
3. **Langkah 3 — Tinjau & Kirim:** Periksa ringkasan kegiatan, centang pernyataan persetujuan tata tertib, lalu klik **Kirim Pengajuan Sekarang**.

---

### 5.1 Jalur Mahasiswa (`MAHASISWA`)
1. **Unggah Proposal PDF (Wajib):** Pada Langkah 2, unggah tepat **1 berkas PDF** surat permohonan/proposal kegiatan yang sudah ditandatangani (maksimal **5 MB**).
2. **Pengiriman (`DRAFT` → `SUBMITTED`):** Saat dikirim, sistem membuat draft, mengunggah PDF secara privat, dan langsung mengirimkan pengajuan (`SUBMITTED`).
3. **Pemeriksaan Admin (`UNDER_REVIEW`):** Pengelola Rumah Tangga memeriksa kelengkapan proposal dan jadwal.
4. **Kemungkinan Hasil:**
   - **Disetujui Langsung (`CONFIRMED`):** Mahasiswa tidak melalui tahap `APPROVER` dan tidak ada pembayaran.
   - **Diminta Perbaikan (`REVISION_REQUESTED`):** Buka detail pengajuan di `/dashboard/[id]`, baca catatan Admin, unggah PDF perbaikan (atau ubah rincian kegiatan/jadwal), isi catatan perbaikan, lalu klik **Kirim Ulang Pengajuan** (kembali ke `SUBMITTED`).
   - **Ditolak (`REJECTED`):** Baca alasan penolakan di riwayat pengajuan.
5. **Pelaksanaan:** Koordinasikan serah-terima kunci dengan Penjaga Gedung pada hari acara.

---

### 5.2 Jalur Dosen & Teknisi (`DOSEN_PEGAWAI`)
1. **Pengajuan Langsung (`SUBMITTED`):** Isi formulir di `/dashboard/ajukan` tanpa perlu mengunggah proposal PDF. Setelah dikirim, status langsung menjadi **`SUBMITTED`**.
2. **Pemeriksaan Awal Admin (`UNDER_REVIEW`):** Pengelola Rumah Tangga memeriksa berkas & jadwal lalu meneruskan pengajuan (`FORWARD`) ke tahap persetujuan.
3. **Persetujuan Pejabat (`AWAITING_APPROVAL`):** `APPROVER` memeriksa dan memberi keputusan di `/persetujuan`:
   - **Disetujui (`CONFIRMED`):** Jadwal resmi terkunci untuk peminjaman internal (tanpa pembayaran).
   - **Ditolak (`REJECTED`):** Pengajuan dihentikan dengan catatan alasan.
4. **Pelaksanaan:** Penjaga Gedung mencatat serah kunci & pengembalian kunci di `/admin/handover`, lalu Admin menutup kegiatan menjadi `COMPLETED`.

---

### 5.3 Jalur Masyarakat Umum (`UMUM`)
1. **Pilih Gedung & Cek Estimasi Tarif:**
   - Pada Langkah 1 pilih gedung yang membuka penyewaan umum.
   - Pada Langkah 2 pastikan durasi tidak melebihi batas tarif (pada **Gedung GSG** dan ruang paket 8 jam, durasi maksimal adalah **8 jam / 480 menit**). Pastikan kotak kuning **Estimasi Tarif Sewa BLU Polinela** tampil dengan nominal tarifnya sebelum melanjutkan.
   - Pada Langkah 3 pastikan **Estimasi Tagihan BLU** tampil, lalu klik **Kirim Pengajuan Sekarang** → status **`SUBMITTED`**.
2. **Pemeriksaan Admin (`UNDER_REVIEW` → `AWAITING_APPROVAL`):**
   - Admin Rumah Tangga memulai tinjauan (`Mulai Tinjau`) lalu meneruskan ke Approver (`Teruskan ke Approver`).
3. **Persetujuan & Penerbitan Tagihan (`AWAITING_PAYMENT`):**
   - `APPROVER` menyetujui pengajuan sekaligus menetapkan **Batas Waktu Pembayaran (`paymentDueAt`)**.
   - Status berubah menjadi **`AWAITING_PAYMENT`** (slot waktu dikunci sementara menunggu pelunasan sebelum tenggat).
4. **Pembayaran & Unggah Bukti Transfer (di `/dashboard/[id]`):**
   - Buka detail pengajuan. Pada kotak **Pembayaran Sewa**, periksa **Tujuan Pembayaran Resmi**:
     - **Bank:** `BCA`
     - **Atas Nama:** `Orlean Wonkly Khatulistiwa`
     - **Nomor Rekening:** `02319988` *(rekening demonstrasi)*
   - Lakukan transfer sesuai nominal tagihan sebelum **Batas Waktu Pembayaran**.
   - **Langkah A:** Isi kolom **Nomor Referensi Transfer / Bukti Bayar** (minimal 3 karakter, mis. `TRX-20261208-001`) lalu klik **Catat Referensi**.
   - **Langkah B:** Pada form unggah yang muncul di bawahnya, pilih file **Bukti Pembayaran** (`PDF`, `JPG`, atau `PNG`, maks. **5 MB**) lalu klik **Simpan Bukti Pembayaran**.
5. **Verifikasi BLU (`CONFIRMED` atau Ditolak):**
   - Petugas **BLU (`PAYMENT_VERIFIER`)** memeriksa bukti transfer di `/admin/pembayaran`.
   - Jika valid → status pengajuan resmi berubah menjadi **`CONFIRMED`**.
   - Jika referensi/bukti ditolak (`FAILED`) → pemohon dapat mencatat referensi baru dan mengunggah ulang bukti pembayaran selama batas waktu `paymentDueAt` belum lewat.
6. **Pelaksanaan & Penutupan:**
   - Pada hari acara, Penjaga Gedung mencatat **Check-in** (serah kunci) & **Check-out** (kembali kunci), lalu Admin menutup status kegiatan menjadi **`COMPLETED`**.

> [!NOTE]
> **Pembatalan Mandiri oleh Pemohon:** Pemohon dapat membatalkan pengajuan secara mandiri selama status masih berada di `DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, atau `REVISION_REQUESTED`. Setelah masuk `AWAITING_APPROVAL`, `AWAITING_PAYMENT`, atau `CONFIRMED`, pembatalan tidak dapat dilakukan sendiri oleh pemohon.

---

## Bab 6 — Panduan Pengelola & Operator (Per Role)

### 6.1 Pengelola Rumah Tangga (`ADMIN`)
Login menggunakan `admin@polinela.ac.id` (`AdminPolinela2026!`) untuk mengakses seluruh modul tata kelola:

1. **Pemeriksaan Pengajuan (`/admin` atau `/admin/antrean`):**
   - Buka pengajuan berstatus **`SUBMITTED`**, klik **Mulai Tinjau** → status menjadi **`UNDER_REVIEW`**.
   - Unduh/periksa proposal PDF (jika pemohon `MAHASISWA`).
   - Pada status **`UNDER_REVIEW`**, pilih tindakan sesuai kategori:
     - **Mahasiswa:** `Setujui Langsung` (`CONFIRM_STUDENT`), `Minta Revisi` (`REQUEST_REVISION` + catatan minimal 3 karakter), atau `Tolak` (`REJECT` + catatan minimal 3 karakter).
     - **Dosen/Pegawai & Masyarakat Umum:** `Teruskan ke Approver` (`FORWARD`) atau `Tolak` (`REJECT` + catatan minimal 3 karakter).
2. **Verifikasi Akun & Penugasan (`/admin/verifikasi-akun` & `/admin/penugasan`):**
   - Meninjau berkas identitas pendaftar baru (`APPROVED` / `REJECTED` dengan catatan minimal 6 karakter).
   - Mengotorisasi akun institusi (`@polinela.ac.id`) dan menugaskan `APPROVER` atau `BUILDING_OFFICER` ke gedung tertentu.
3. **Pengelolaan Gedung, Tarif, & Blokir (`/admin/gedung` & `/admin/jadwal`):**
   - Mengelola data gedung, fasilitas, blokir jadwal pemeliharaan (`BuildingBlock`), dan tarif sewa.
4. **Penutupan Kegiatan (`CONFIRMED` → `COMPLETED`):**
   - Dilakukan melalui detail pengajuan di `/admin` atau tab penyelesaian di `/admin/gedung`.
   - **Syarat wajib penutupan:** Penjaga Gedung sudah mencatat **serah kunci** dan **pengembalian kunci**, **serta** waktu mulai acara (`startsAt`) telah terlewati.
5. **Rekap & Trafik (`/admin/rekap` & `/admin/trafik`):**
   - Mengunduh laporan rekap resmi dalam format **PDF** dan **Excel (`.xlsx`)** serta memantau statistik kunjungan portal publik.

---

### 6.2 Pemberi Persetujuan (`APPROVER`)
Login menggunakan `admin@polinela.ac.id` (`AdminPolinela2026!`) atau akun `APPROVER` yang ditugaskan pada gedung terkait, lalu buka **`/persetujuan`**:

1. Daftar antrean menampilkan pengajuan berstatus **`AWAITING_APPROVAL`** pada gedung yang berada dalam cakupan penugasan Anda.
2. Buka detail pengajuan, tinjau jadwal & rincian kegiatan, lalu pilih pada panel **Keputusan Persetujuan Akhir**:
   - **Untuk `DOSEN_PEGAWAI`:** Pilih `Setujui Pengajuan (Konfirmasi Peminjaman)` → status langsung menjadi **`CONFIRMED`**.
   - **Untuk `UMUM`:** Pilih `Setujui Pengajuan (Terbitkan Tagihan Sewa)` dan isi **Batas Waktu Pembayaran (`paymentDueAt`)**. Pastikan tanggal/jam batas bayar berada **di masa depan dan sebelum jam mulai kegiatan (`startsAt`)** → status menjadi **`AWAITING_PAYMENT`**.
   - **Jika Menolak:** Pilih `Tolak Pengajuan` dan isi alasan penolakan (minimal 3 karakter) → status menjadi **`REJECTED`**.

---

### 6.3 Badan Layanan Umum / BLU (`PAYMENT_VERIFIER`)
Login menggunakan `blu@polinela.ac.id` (`BluPolinela2026!`):

1. **Verifikasi Pembayaran (`/admin/pembayaran`):**
   - Antrean menampilkan pembayaran sewa umum yang berstatus **`PENDING_VERIFICATION`**.
   - Klik **Unduh Bukti Pembayaran** (jika tersedia) dan cocokkan nominal transfer dengan **mutasi rekening tujuan** (`BCA · Orlean Wonkly Khatulistiwa · 02319988`).
   - Pilih salah satu keputusan:
     - **Verifikasi & Konfirmasi:** Pembayaran menjadi `VERIFIED` dan pengajuan otomatis menjadi **`CONFIRMED`**.
     - **Tolak Referensi:** Isi catatan alasan (minimal 3 karakter). Pembayaran menjadi `FAILED` dan pemohon dapat mengirim referensi/bukti baru selama belum melewati batas waktu bayar.
2. **Pengelolaan Master Tarif Sewa (`/admin/gedung` → Tab Tarif Sewa):**
   - Menambah, mengubah, atau mengaktifkan/menonaktifkan tarif sewa luar kampus (`EXTERNAL`), termasuk mengatur status **`isBookable`** dan batas durasi maksimal (`maxDurationMinutes`).

---

### 6.4 Penjaga Gedung (`BUILDING_OFFICER`)
Login menggunakan `penjaga@polinela.ac.id` (`PenjagaPolinela2026!`):

1. **Antrean Serah-Terima Kunci (`/admin/handover`) & Jadwal (`/admin/jadwal`):**
   - Hanya menampilkan pengajuan berstatus **`CONFIRMED`** untuk gedung yang ditugaskan kepada petugas tersebut.
2. **Check-in (Penyerahan Kunci):**
   - Saat pemohon mengambil kunci, catat penyerahan kunci beserta **kondisi awal fasilitas (`conditionBefore`)** dan catatan tambahan jika ada.
3. **Check-out (Pengembalian Kunci):**
   - Setelah acara selesai dan kunci dikembalikan, catat pengembalian kunci beserta **kondisi akhir ruangan (`conditionAfter`)**.
   - Setelah tahap ini selesai, status siap ditutup menjadi **`COMPLETED`** oleh Admin Rumah Tangga.

---

## Bab 7 — Kamus Status Pengajuan & Diagram Alur Lengkap

| Status | Arti di Sistem | Siapa yang Bertindak Berikutnya? |
| :--- | :--- | :--- |
| `DRAFT` | Draft awal khusus Mahasiswa sebelum PDF diunggah | **Mahasiswa** (unggah PDF & kirim) |
| `SUBMITTED` | Pengajuan baru terkirim | **Admin** (`Mulai Tinjau` di `/admin`) |
| `UNDER_REVIEW` | Sedang diperiksa kelengkapan berkas & jadwal oleh Admin | **Admin** (`Setujui Mahasiswa` / `Minta Revisi` / `Teruskan ke Approver` / `Tolak`) |
| `REVISION_REQUESTED` | Admin meminta perbaikan berkas/rincian (khusus Mahasiswa) | **Mahasiswa** (perbaiki & klik `Kirim Ulang Pengajuan`) |
| `AWAITING_APPROVAL` | Menunggu keputusan pejabat penyetuju | **Approver** (`/persetujuan`) |
| `AWAITING_PAYMENT` | Tagihan sewa umum terbit, slot dikunci sementara | **Pemohon Umum** (transfer, catat referensi, unggah bukti) → lalu **BLU** (`/admin/pembayaran`) |
| `CONFIRMED` | Disetujui resmi & siap dilaksanakan | **Penjaga Gedung** (`/admin/handover`: Check-in & Check-out) |
| `COMPLETED` | Acara & pengembalian kunci selesai ditutup | Selesai (arsip & rekap) |
| `REJECTED` | Pengajuan ditolak | Selesai |
| `CANCELLED` | Dibatalkan oleh pemohon sebelum persetujuan/pembayaran | Selesai (slot dilepas) |
| `EXPIRED` | Melewati batas waktu pembayaran tanpa bukti valid | Selesai (slot dilepas otomatis) |

---

## Bab 8 — Daftar Gedung, Ketentuan Demo Rekening BCA, & Troubleshooting

### 8.1 Kesiapan 15 Gedung/Ruang Saat Ini

| Kategori Layanan | Daftar Gedung / Ruang |
| :--- | :--- |
| **Peminjaman Internal + Sewa Umum** | **Gedung GSG** *(tarif sewa umum siap dipesan, maks. 8 jam)* |
| **Peminjaman Internal Saja (`internalLoanEnabled = true`)** | Gedung CB, Gedung QB, Gedung Sakura |
| **Sewa Umum Siap Dipesan (`isBookable = true`, maks. 8 jam)** | Ruang Rapat Gedung H, Ruang Rapat Gedung Seroja, Ruang Rapat Gedung KHD, Ruang Rapat Gedung A, Ruang Seminar Gedung S, Ruang Seminar Gedung Q, Laboratorium Teknologi Hasil Pertanian |
| **Sewa Umum — Tarif Informasi (`isBookable = false`)** | Smartroom Class, Ruang Kelas Biasa, Laboratorium Komputer, Ruang Sidang Utama *(perlu diaktifkan tarif `isBookable`-nya di `/admin/gedung` bila ingin dipesan langsung)* |

### 8.2 Konfigurasi Demo Online yang Aktif di VPS (`veneuconnect.web.id`)
- **Rekening Pembayaran Resmi (Demo):** Bank **BCA**, Atas Nama **Orlean Wonkly Khatulistiwa**, Nomor Rekening **`02319988`** (`PUBLIC_RENTAL_OPEN="true"`).
- **Email Pengirim Verifikasi (SMTP):** Gmail SMTP (`putratego91@gmail.com` pada `smtp.gmail.com:587`).

### 8.3 Troubleshooting Cepat Saat Pengujian / Demo

| Masalah / Pesan | Penyebab | Solusi Cepat |
| :--- | :--- | :--- |
| **Pengajuan umum gagal (`400 Bad Request`) & Estimasi Tagihan tidak muncul** | Durasi sewa melebihi batas tarif (misal memilih `07.00–18.00` = 11 jam sementara batas `Gedung GSG` adalah **8 jam / 480 menit**), atau memilih ruang yang tarifnya masih `isBookable = false`. | Pilih rentang waktu maksimal **8 jam** (mis. `08.00–16.00 WIB`) dan pastikan kotak kuning **Estimasi Tarif Sewa BLU Polinela** tampil sebelum ke Langkah 3. |
| **Batas Waktu Pembayaran ditolak saat Approve** | `paymentDueAt` berada di masa lalu atau **setelah** jam mulai kegiatan (`startsAt`). | Set `paymentDueAt` di masa depan dan **lebih awal** dari `startsAt` acara. |
| **Tombol "Tandai Selesai (`COMPLETED`)" belum aktif** | Kunci belum dicatat kembali oleh Penjaga Gedung, **atau** waktu mulai acara (`startsAt`) masih di masa depan. | Pastikan Penjaga Gedung sudah mencatat Check-in & Check-out di `/admin/handover` dan `startsAt` acara sudah terlewati. |
| **Email verifikasi belum masuk setelah daftar** | Cek folder Spam Gmail, atau cek format `BETTER_AUTH_URL` di `.env` VPS. | Cek tab **Spam/Promosi** Gmail; pastikan di `.env` VPS `BETTER_AUTH_URL="https://veneuconnect.web.id"` tanpa trailing `/`. |
| **Pendaftar Mahasiswa/Dosen masih tampil sebagai Masyarakat Umum** | Akun baru memang berstatus `UMUM` sampai Admin menyetujui berkas KTM/pegawainya, atau pengguna belum login ulang setelah disetujui. | Setujui berkas di `/admin/verifikasi-akun`, lalu minta pengguna **keluar dan masuk kembali**. |

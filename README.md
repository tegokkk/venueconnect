<p align="center">
  <img src="./docs/screenshots/landing-venueconnect.jpg" alt="VenueConnect Polinela — Portal Reservasi, Peminjaman, dan Penyewaan Gedung Politeknik Negeri Lampung" width="100%" />
</p>

<h1 align="center">VenueConnect Polinela</h1>

<p align="center">
  <strong>Sistem Informasi Reservasi, Peminjaman Internal, dan Penyewaan Fasilitas &amp; Gedung Politeknik Negeri Lampung.</strong><br />
  Telusuri 15 gedung kampus secara real-time, periksa kalender ketersediaan bebas bentrok, ajukan peminjaman atau penyewaan dalam satu alur terintegrasi, lengkap dengan verifikasi BLU, serah-terima kunci, serta rekap analitik PDF &amp; Excel.
</p>

<p align="center">
  <a href="https://veneuconnect.web.id/">Live Production App</a> ·
  <a href="https://veneuconnect.web.id/api/v1/buildings">API Katalog Gedung</a> ·
  <a href="./docs/07-panduan-operasional.md">Panduan Operasional</a> ·
  <a href="./docs/02-database.md">Skema Database</a> ·
  <a href="./docs/SECURITY.md">Keamanan</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+" />
  <img src="https://img.shields.io/badge/Next.js-16%20(Turbopack)-000000?logo=next.js&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=20232A" alt="React 19" />
  <img src="https://img.shields.io/badge/TailwindCSS-4-38B2AC?logo=tailwind-css&logoColor=white" alt="TailwindCSS 4" />
  <img src="https://img.shields.io/badge/Better%20Auth-1.7-111827?logo=shield&logoColor=white" alt="Better Auth" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white" alt="Prisma 7" />
  <img src="https://img.shields.io/badge/PostgreSQL-12%2B%20(btree__gist)-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Deploy-Nginx%20%2B%20PM2%20%2B%20SSL-009639?logo=nginx&logoColor=white" alt="Nginx + PM2 + SSL" />
</p>

---

## Daftar Isi

1. [Ringkasan Proyek](#ringkasan-proyek)
2. [Fitur Unggulan](#fitur-unggulan)
3. [Arsitektur & Diagram Alur](#arsitektur--diagram-alur)
4. [Peran Pengguna (RBAC)](#peran-pengguna-rbac)
5. [Katalog 15 Gedung & Fasilitas Kampus](#katalog-15-gedung--fasilitas-kampus)
6. [Ringkasan Endpoint API Utama](#ringkasan-endpoint-api-utama)
7. [Struktur Repositori](#struktur-repositori)
8. [Panduan Instalasi & Menjalankan Lokal](#panduan-instalasi--menjalankan-lokal)
9. [Variabel Lingkungan (Environment Variables)](#variabel-lingkungan-environment-variables)
10. [Panduan Deployment (VPS Ubuntu + Nginx + PM2 + SSL)](#panduan-deployment-vps-ubuntu--nginx--pm2--ssl)
11. [Keamanan & Privasi](#keamanan--privasi)
12. [Daftar Perintah (Commands)](#daftar-perintah-commands)
13. [Pembaruan Terbaru](#pembaruan-terbaru)
14. [Lisensi & Kontributor](#lisensi--kontributor)

---

## Ringkasan Proyek

**VenueConnect Polinela** adalah platform reservasi fasilitas kampus resmi untuk **Politeknik Negeri Lampung** yang menyatukan layanan **peminjaman internal sivitas akademika** (Mahasiswa, Dosen, & Teknisi) serta **penyewaan eksternal masyarakat umum** di bawah pengelolaan Subbagian Rumah Tangga, Badan Layanan Umum (BLU), dan Penjaga Gedung.

Sistem dirancang dengan arsitektur terpisah antara **Frontend Web (`:3000`)** dan **Backend API (`:3001`)** di balik satu reverse proxy:
- **Anti-Bentrok di Level Database**: Menggunakan constraint PostgreSQL `EXCLUDE USING gist` (`btree_gist`) sehingga dua reservasi pada gedung dan rentang waktu yang sama mustahil tersimpan bersamaan.
- **Alur Berbasis Peran (Multi-Role RBAC)**: Memisahkan kewenangan secara tegas antara Pemohon, Pengelola Rumah Tangga (`ADMIN`), Pemberi Persetujuan (`APPROVER`), Verifikator Pembayaran (`PAYMENT_VERIFIER` / BLU), dan Petugas Gedung (`BUILDING_OFFICER`).
- **Pelaporan & Analitik Terintegrasi**: Dilengkapi grafik tren pemakaian gedung (per minggu, per bulan, per tahun) serta ekspor laporan rekap resmi berformat **PDF** dan **Excel (`.xlsx`)** tanpa dependensi eksternal berat.
- **Penyimpanan Berkas Privat**: Proposal kegiatan, KTM/identitas, dan bukti transfer disimpan secara privat (disk terproteksi VPS atau bucket S3-compatible) dan hanya dapat diakses melalui otorisasi sesi.

---

## Fitur Unggulan

### 1. Portal Publik & Pengalaman Pemohon
- **Landing & Pencarian Cepat**: Pencarian gedung berdasarkan nama/area, tanggal rencana, dan kapasitas minimum dengan pintasan cepat ke gedung populer (GSG, Sakura, Gedung CB, Gedung QB).
- **Katalog 15 Gedung Kampus (`/gedung`)**: Informasi kapasitas, fasilitas pendukung, ketentuan pemakaian, dan tarif resmi BLU.
- **Kalender Ketersediaan Real-Time (`/jadwal`)**: Visualisasi jadwal terpakai dan blokir pemeliharaan berbasis FullCalendar dengan zona waktu konsisten (`Asia/Jakarta`).
- **Pengajuan Terpandu (`/pengajuan/baru` & `/dashboard`)**:
  - Jalur **Mahasiswa**: Peminjaman internal gratis dengan unggah proposal PDF dan verifikasi KTM.
  - Jalur **Dosen & Teknisi**: Peminjaman internal kegiatan jurusan/tridharma/unit kerja melalui persetujuan instansi.
  - Jalur **Masyarakat Umum**: Penyewaan berbayar dengan kalkulasi tarif otomatis BLU dan unggah bukti transfer.
- **Pelacakan Status & Notifikasi**: Pantau progres permohonan dari pengajuan, tinjauan berkas, persetujuan, pembayaran, hingga check-in/check-out.

### 2. Panel Pengelola Rumah Tangga & Approver
- **Antrean & Tinjauan Berkas (`/admin/antrean`, `/admin/review`)**: Pemeriksaan kelengkapan proposal, permintaan revisi, persetujuan langsung mahasiswa, atau penerusan ke tahap Approver (`/persetujuan`).
- **Manajemen Gedung, Fasilitas & Blokir Jadwal (`/admin/gedung`)**: Kelola profil gedung, fasilitas, tarif sewa, serta blokir jadwal pemeliharaan.
- **Penugasan Akun & Pemegang Kunci (`/admin/penugasan`)**: Penugasan staf gedung cepat menggunakan dropdown akun pemegang kunci serta tab terpisah antara *Penugasan Gedung* dan *Akun Tersedia*.
- **Analitik & Rekap Laporan (`/admin/rekap`, `/admin/trafik`)**:
  - Grafik analitik tren pemesanan per minggu, per bulan, dan per tahun (semua gedung atau per gedung).
  - Ekspor rekap transaksi ke **PDF** siap cetak dan **Excel (`.xlsx`)** 3 sheet (*Ringkasan*, *Rekap Per Gedung*, *Detail Transaksi*).
  - Pemantauan trafik kunjungan halaman website.

### 3. Panel BLU & Penjaga Gedung
- **Verifikasi Pembayaran BLU (`/admin/pembayaran`)**: Pemeriksaan bukti transfer sewa eksternal, konfirmasi pembayaran, atau penolakan referensi dengan SLA tinjauan.
- **Serah-Terima & Pengembalian Kunci (`/admin/handover`, `/admin/pengembalian`)**: Pencatatan check-in serah kunci, kondisi awal ruangan, dan check-out pengembalian kunci oleh Penjaga Gedung sebelum transaksi ditutup.

---

## Arsitektur & Diagram Alur

### Arsitektur Sistem

```mermaid
flowchart TB
    User["Browser Pengguna (Pemohon & Operator)"] -->|HTTPS 443| Nginx["Nginx Reverse Proxy + SSL Let's Encrypt"]
    Nginx --> FE["Frontend Next.js 16 (:3000)"]
    FE -->|Proxy /api/*| BE["Backend API Next.js 16 (:3001)"]
    BE -->|Prisma 7 + pg| DB[("PostgreSQL + btree_gist")]
    BE -->|Private Docs| Storage[("Private Storage (Local / S3)")]
    Cron["Cron Job (5 Menit & Harian 02:00)"] -->|booking:expire| BE
    Cron -->|pg_dump backup| DB
```

### Alur Status Pengajuan

```mermaid
flowchart LR
    A["Pemohon Ajukan Kegiatan (SUBMITTED)"] --> B["Rumah Tangga - ADMIN (UNDER_REVIEW)"]
    B -->|Mahasiswa| C["Disetujui (CONFIRMED)"]
    B -->|Dosen / Umum| D["Approver (AWAITING_APPROVAL)"]
    D -->|Internal Dosen| C
    D -->|Sewa Umum| E["Menunggu Bayar (AWAITING_PAYMENT)"]
    E -->|Unggah Bukti| F["BLU Verifikasi (PAYMENT_UNDER_REVIEW)"]
    F -->|Valid| C
    C --> G["Penjaga Gedung (Check-in & Check-out Kunci)"]
    G --> H["Admin Tutup Kegiatan (COMPLETED)"]
```

---

## Peran Pengguna (RBAC)

| Peran | Kode Role | Unit / Kategori | Halaman Utama | Kewenangan Inti |
| :--- | :--- | :--- | :--- | :--- |
| **Pengelola Rumah Tangga** | `ADMIN` | `SUBBAGIAN_RUMAH_TANGGA` | `/admin`, `/admin/antrean`, `/admin/rekap` | Tinjau berkas, kelola gedung & penugasan, ekspor rekap PDF/Excel, tutup transaksi selesai |
| **Pemberi Persetujuan** | `APPROVER` | `SUBBAGIAN_RUMAH_TANGGA` | `/persetujuan` | Memberikan persetujuan atau penolakan akhir untuk pengajuan Dosen/Teknisi & Masyarakat Umum |
| **Badan Layanan Umum** | `PAYMENT_VERIFIER` | `BLU_POLINELA` | `/admin/pembayaran`, `/admin/gedung` | Verifikasi/tolak bukti bayar sewa eksternal dan kelola master tarif sewa BLU |
| **Petugas Gedung** | `BUILDING_OFFICER` | `PENJAGA_GEDUNG` | `/admin/handover`, `/admin/jadwal` | Catat serah kunci saat check-in dan pengembalian kunci beserta kondisi fasilitas saat check-out |
| **Pemohon (Member)** | `MEMBER` | `MAHASISWA`, `DOSEN_PEGAWAI`, `UMUM` | `/dashboard`, `/pengajuan/baru` | Cek ketersediaan jadwal, buat pengajuan, unggah dokumen/bukti bayar, pantau status |

> Daftar akun pengujian lokal tersedia di [AKUN_LOGIN_VENUECONNECT.md](./AKUN_LOGIN_VENUECONNECT.md). Untuk lingkungan produksi, pastikan selalu mengganti kata sandi bawaan atau memprovision akun admin melalui `npm run admin:provision`.

---

## Katalog 15 Gedung & Fasilitas Kampus

Seluruh 15 gedung dan ruang resmi Politeknik Negeri Lampung telah terdata di dalam katalog sistem dengan slug unik, fasilitas, ketentuan pemakaian, serta dukungan tarif BLU:

| Kategori | Nama Gedung / Ruang | Slug API |
| :--- | :--- | :--- |
| **Gedung Utama & Serbaguna** | Gedung GSG | `gedung-gsg` |
| | Gedung Sakura | `gedung-sakura` |
| | Gedung CB | `gedung-cb` |
| | Gedung QB | `gedung-qb` |
| **Ruang Seminar & Sidang** | Ruang Sidang Utama | `ruang-sidang-utama` |
| | Ruang Seminar Gedung Q | `ruang-seminar-gedung-q` |
| | Ruang Seminar Gedung S | `ruang-seminar-gedung-s` |
| **Ruang Rapat** | Ruang Rapat Gedung A (kapasitas 20) | `ruang-rapat-gedung-a` |
| | Ruang Rapat Gedung H (kapasitas 50) | `ruang-rapat-gedung-h` |
| | Ruang Rapat Gedung KHD (kapasitas 20) | `ruang-rapat-gedung-khd` |
| | Ruang Rapat Gedung Seroja (kapasitas 20) | `ruang-rapat-gedung-seroja` |
| **Laboratorium & Ruang Kelas** | Laboratorium Komputer | `laboratorium-komputer` |
| | Laboratorium Teknologi Hasil Pertanian | `laboratorium-teknologi-hasil-pertanian` |
| | Smartroom Class | `smartroom-class` |
| | Ruang Kelas Biasa | `ruang-kelas-biasa` |

---

## Ringkasan Endpoint API Utama

| Kelompok | Method & Endpoint | Deskripsi |
| :--- | :--- | :--- |
| **Autentikasi** | `POST /api/auth/sign-in/email` | Login pengguna (Better Auth session cookie) |
| | `GET /api/v1/me` | Profil, role aktif, dan kategori akun pengguna login |
| **Publik & Katalog** | `GET /api/v1/buildings` | Daftar seluruh gedung aktif beserta fasilitas & tarif |
| | `GET /api/v1/buildings/:slug/availability` | Cek ketersediaan jadwal & blokir pemeliharaan gedung |
| | `GET /api/v1/buildings/:slug/quote` | Estimasi tarif sewa resmi BLU berdasarkan durasi |
| | `GET /api/v1/service-info` | Informasi kontak layanan, rekening BLU, & ketentuan |
| **Pemohon (Member)** | `POST /api/v1/bookings` | Membuat pengajuan peminjaman internal / sewa eksternal |
| | `POST /api/v1/bookings/:id/documents` | Unggah proposal PDF / dokumen pendukung (maks. 5 MB) |
| | `POST /api/v1/bookings/:id/payment-proof` | Unggah bukti transfer pembayaran sewa BLU |
| **Admin & Approver** | `GET /api/v1/admin/bookings/summary` | Ringkasan operasional & data grafik analitik (`?mode=analytics`) |
| | `GET /api/v1/admin/bookings/recap` | Ekspor rekap transaksi format **PDF** dan **Excel (`.xlsx`)** |
| | `GET /api/v1/admin/accounts?list=1` | Daftar akun pemegang kunci & operator untuk penugasan gedung |
| **BLU & Petugas** | `POST /api/v1/payments/:id/verify` / `reject` | Verifikasi atau penolakan bukti bayar oleh BLU |
| | `POST /api/v1/bookings/:id/checkin` / `checkout` | Pencatatan serah-terima & pengembalian kunci oleh Penjaga Gedung |

---

## Struktur Repositori

```text
venueconnect/
├── backend/                        # Backend API (Next.js 16 Route Handlers, Better Auth, Prisma 7)
│   ├── prisma/                     # Schema database, 16 migrasi PostgreSQL, & seed master data
│   ├── scripts/                    # Validasi env produksi, pembersihan data dummy, & tes terisolasi
│   ├── src/
│   │   ├── app/api/                # Endpoint /api/auth/* dan /api/v1/*
│   │   └── server/                 # Domain logic, auth, storage provider, & generator PDF/Excel
│   └── test/                       # Unit & integration tests
├── frontend/                       # Frontend Web (Next.js 16 App Router, React 19, TailwindCSS 4)
│   └── src/
│       ├── app/                    # Rute publik, (member), dan (operator)/admin/*
│       ├── components/             # UI primitives, shell layout, kalender, & panel analitik
│       └── lib/                    # API client, utilitas format, & konfigurasi
├── docs/                           # PRD, arsitektur, skema DB, audit, panduan operasional, & screenshots
├── scripts/                        # Utilitas operasional (auto-expire booking, backup, restore drill)
├── deploy/                         # Referensi konfigurasi deployment
├── docker-compose.prod.yml         # Orkestrasi kontainer produksi (opsional)
└── AKUN_LOGIN_VENUECONNECT.md      # Referensi akun pengujian lokal
```

---

## Panduan Instalasi & Menjalankan Lokal

### 1. Prasyarat
- **Node.js**: v22.12 atau lebih baru
- **PostgreSQL**: v12 atau lebih baru dengan ekstensi `btree_gist`
- **Git**

### 2. Clone Repositori
```bash
git clone https://github.com/tegokkk/venueconnect.git
cd venueconnect
```

### 3. Setup Backend (`http://localhost:3001`)
```bash
cd backend
cp .env.example .env
# Edit .env dan sesuaikan DATABASE_URL, BETTER_AUTH_SECRET, dan JOB_SECRET

npm ci
npm run db:deploy        # Terapkan seluruh 16 migrasi Prisma
npm run db:seed          # Muat data master gedung, tarif, dan akun pengembangan
npm run dev              # Jalankan API backend di http://localhost:3001
```

> Pastikan ekstensi `btree_gist` aktif di database PostgreSQL Anda (`CREATE EXTENSION IF NOT EXISTS "btree_gist";`).

### 4. Setup Frontend (`http://localhost:3000`)
Buka terminal baru:
```bash
cd frontend
cp .env.example .env     # Default BACKEND_API_ORIGIN="http://localhost:3001"
npm ci
npm run dev              # Jalankan aplikasi web di http://localhost:3000
```

---

## Variabel Lingkungan (Environment Variables)

### Backend (`backend/.env`)

| Variabel | Wajib | Deskripsi |
| :--- | :---: | :--- |
| `DATABASE_URL` | Ya | Connection string PostgreSQL (`postgresql://user:pass@host:5432/db?schema=public`) |
| `BETTER_AUTH_URL` | Ya | Origin publik aplikasi (produksi wajib `https://domain-anda/`, misal `https://veneuconnect.web.id/`) |
| `BETTER_AUTH_SECRET` | Ya | Kunci rahasia acak minimal 32 karakter untuk penandatanganan sesi |
| `JOB_SECRET` | Ya | Kunci rahasia acak minimal 32 karakter untuk cron job internal (`booking:expire`) |
| `APP_TIME_ZONE` | Ya | Zona waktu operasional & batas kalender analitik (default: `Asia/Jakarta`) |
| `STORAGE_PROVIDER` | Ya | Penyimpanan berkas privat: `s3` (Cloudflare R2 / S3) atau `local` |
| `STORAGE_LOCAL_PATH` | Opsional | Direktori penyimpanan lokal privat saat `STORAGE_PROVIDER="local"` |
| `STORAGE_S3_BUCKET` / `REGION` / `ENDPOINT` | Opsional | Kredensial bucket S3-compatible saat `STORAGE_PROVIDER="s3"` |
| `SMTP_HOST` / `PORT` / `USER` / `PASSWORD` / `FROM` | Opsional | Konfigurasi SMTP untuk email verifikasi & reset kata sandi |
| `ALLOW_LOCAL_STORAGE` / `ALLOW_NO_SMTP` / `ALLOW_HTTP_ORIGIN` | Opsional | Flag opt-in eksplisit jika deploy single-VPS tanpa S3/SMTP atau sementara di HTTP |
| `PAYMENT_REVIEW_SLA_HOURS` | Opsional | Batas SLA verifikasi pembayaran BLU dalam jam (default: `24`) |

### Frontend (`frontend/.env`)

| Variabel | Wajib | Deskripsi |
| :--- | :---: | :--- |
| `BACKEND_API_ORIGIN` | Ya | Alamat internal backend API (default: `http://127.0.0.1:3001`) |
| `NEXT_PUBLIC_APP_TIME_ZONE` | Opsional | Zona waktu tampilan frontend (default: `Asia/Jakarta`) |

---

## Panduan Deployment (VPS Ubuntu + Nginx + PM2 + SSL)

Arsitektur produksi aktif saat ini berjalan pada satu VPS Ubuntu (**PostgreSQL + Backend + Frontend + Nginx + SSL Certbot**):

1. **Siapkan Database PostgreSQL**:
   ```bash
   sudo -u postgres psql -c "CREATE USER venueconnect WITH PASSWORD 'PASSWORD_KUAT';"
   sudo -u postgres psql -c "CREATE DATABASE venueconnect_db OWNER venueconnect;"
   sudo -u postgres psql -d venueconnect_db -c 'CREATE EXTENSION IF NOT EXISTS "btree_gist";'
   ```
2. **Build Backend & Frontend**:
   ```bash
   cd /var/www/venueconnect/backend
   npm ci && npm run db:deploy && npm run build

   cd /var/www/venueconnect/frontend
   npm ci && npm run build
   ```
3. **Jalankan via PM2** (`ecosystem.config.cjs` memuat `.env` backend `:3001` & frontend `:3000`):
   ```bash
   pm2 start /var/www/venueconnect/ecosystem.config.cjs
   pm2 save && pm2 startup systemd
   ```
4. **Reverse Proxy Nginx & SSL Let's Encrypt**:
   - Arahkan Nginx port `80`/`443` ke `http://127.0.0.1:3000` dengan `client_max_body_size 10M;`.
   - Terbitkan sertifikat HTTPS otomatis dengan `certbot --nginx -d domain-anda.com -d www.domain-anda.com --redirect`.
5. **Jadwalkan Cron Job Operasional**:
   - Auto-expire booking kadaluwarsa setiap 5 menit (`npm run booking:expire`).
   - Backup database harian `pg_dump` pukul `02:00` dengan retensi 14 hari.

---

## Keamanan & Privasi

1. **Proteksi Berkas Privat**: Proposal kegiatan, dokumen identitas, dan bukti pembayaran tidak pernah disimpan di folder publik (`public/`), melainkan melalui endpoint API terautentikasi sesuai peran.
2. **Validasi Konfigurasi Produksi**: Skrip `scripts/validate-production-env.mjs` otomatis memverifikasi kekuatan secret, URL HTTPS, koneksi database, dan konfigurasi storage sebelum server produksi dinyalakan.
3. **Cookie Sesi Aman**: Pada origin `https://`, Better Auth secara otomatis mengaktifkan flag `Secure` dan `HttpOnly` untuk mencegah pembajakan sesi.
4. **Integritas Jadwal & Audit Trail**: Constraint `btree_gist` mencegah double-booking pada level database, dan setiap aksi operator tercatat dalam log audit.

---

## Daftar Perintah (Commands)

### Backend (`backend/`)
| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server backend development pada port `3001` |
| `npm run build` | Membuat production build backend |
| `npm start` | Validasi environment produksi lalu menjalankan server backend (`:3001`) |
| `npm run db:deploy` | Menerapkan migrasi Prisma ke PostgreSQL |
| `npm run db:seed` | Memuat data awal development |
| `npm run booking:expire` | Menjalankan pembersihan/kadaluwarsa otomatis pengajuan melewati batas waktu |
| `npm run test:unit` | Menjalankan suite unit test backend |
| `npm run lint` | Memeriksa kepatuhan linting ESLint |

### Frontend (`frontend/`)
| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan Next.js development server dengan Turbopack pada port `3000` |
| `npm run build` | Membuat production build teroptimasi |
| `npm start` | Menjalankan server Next.js production pada port `3000` |
| `npm run lint` | Memeriksa kepatuhan kode dan linting ESLint |

---

## Pembaruan Terbaru

### November 2026
- **Deploy Produksi HTTPS**: Aplikasi aktif live di [https://veneuconnect.web.id/](https://veneuconnect.web.id/) dengan SSL Let's Encrypt otomatis, PM2, PostgreSQL lokal, dan cron job auto-expire & backup harian.
- **Analitik & Rekap Resmi (`/admin/rekap`)**: Grafik tren pemakaian gedung (per minggu, per bulan, per tahun) dengan filter gedung, serta ekspor laporan **PDF** dan **Excel (`.xlsx`)** 3 sheet.
- **Restrukturisasi Sidebar Operator**: Pemisahan menu `/admin/antrean`, `/admin/rekap`, dan `/admin/trafik` untuk navigasi operasional yang lebih rapi.
- **Penugasan Pemegang Kunci (`/admin/penugasan`)**: Penambahan dropdown pemilihan akun pemegang kunci serta pemisahan tampilan 2 tab (*Penugasan Gedung* & *Akun Tersedia*).
- **Penyederhanaan Antarmuka**: Penghapusan modul asisten chatbot untuk fokus pada alur informasi terstruktur yang cepat, ringan, dan bebas biaya API eksternal.
- **Stabilitas & Audit Keamanan**: Zero vulnerabilities (`npm audit`), pembersihan data dummy pengujian, dan perbaikan Next.js 16 rendering boundaries.

#### Pratinjau Tampilan Terbaru

![Landing VenueConnect Polinela](docs/screenshots/landing-venueconnect.jpg)

---

## Lisensi & Kontributor

- **Pengembang & Pengelola Repositori**: [tegokkk](https://github.com/tegokkk)
- **Proyek**: VenueConnect Polinela — Politeknik Negeri Lampung
- Hak cipta dan penggunaan kode tunduk pada kebijakan pemilik repositori dan kebutuhan operasional Politeknik Negeri Lampung.

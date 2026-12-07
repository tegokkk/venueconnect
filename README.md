<p align="center">
  <img src="./docs/screenshots/landing-venueconnect.jpg" alt="VenueConnect Polinela — Portal Reservasi, Peminjaman, dan Penyewaan Gedung Politeknik Negeri Lampung" width="100%" />
</p>

<h1 align="center">VENUECONNECT POLINELA</h1>

<p align="center">
  <strong>Sistem Informasi Reservasi, Peminjaman Internal, dan Penyewaan Fasilitas &amp; Gedung Politeknik Negeri Lampung.</strong><br />
  Telusuri 15 gedung kampus secara real-time, periksa kalender ketersediaan bebas bentrok, ajukan peminjaman sivitas atau penyewaan umum dalam satu alur terintegrasi, lengkap dengan verifikasi akun, verifikasi BLU, serah-terima kunci, serta rekap analitik PDF &amp; Excel.
</p>

<p align="center">
  <a href="https://veneuconnect.web.id/"><strong>Live Production App</strong></a> &nbsp;·&nbsp;
  <a href="https://veneuconnect.web.id/api/v1/buildings">API Katalog Gedung</a> &nbsp;·&nbsp;
  <a href="https://veneuconnect.web.id/api/v1/service-info">Service Info</a> &nbsp;·&nbsp;
  <a href="./docs/07-panduan-operasional.md">Panduan Operasional</a> &nbsp;·&nbsp;
  <a href="./docs/02-database.md">Skema Database</a> &nbsp;·&nbsp;
  <a href="./docs/SECURITY.md">Keamanan</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22+" />
  <img src="https://img.shields.io/badge/Next.js-16%20(Turbopack)-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=20232A" alt="React 19" />
  <img src="https://img.shields.io/badge/TailwindCSS-4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="TailwindCSS 4" />
  <img src="https://img.shields.io/badge/Better%20Auth-1.7-111827?style=flat-square&logo=shield&logoColor=white" alt="Better Auth" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 7" />
  <img src="https://img.shields.io/badge/PostgreSQL-12%2B%20(btree__gist)-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Deploy-Nginx%20%2B%20PM2%20%2B%20CI%2FCD-009639?style=flat-square&logo=nginx&logoColor=white" alt="Nginx + PM2 + CI/CD" />
</p>

---

## Daftar Isi

1. [Ringkasan Proyek](#ringkasan-proyek)
2. [Pratinjau Antarmuka](#pratinjau-antarmuka)
3. [Fitur Utama](#fitur-utama)
4. [Arsitektur & Alur Sistem](#arsitektur--alur-sistem)
5. [Peran Pengguna (RBAC)](#peran-pengguna-rbac)
6. [Struktur Repositori](#struktur-repositori)
7. [Skema Database & Referensi API](#skema-database--referensi-api)
8. [Katalog 15 Gedung & Fasilitas Kampus](#katalog-15-gedung--fasilitas-kampus)
9. [Instalasi & Menjalankan Lokal](#instalasi--menjalankan-lokal)
10. [Variabel Lingkungan](#variabel-lingkungan)
11. [Panduan Deployment (VPS Ubuntu + Nginx + PM2 + CI/CD)](#panduan-deployment-vps-ubuntu--nginx--pm2--cicd)
12. [Keamanan & Privasi](#keamanan--privasi)
13. [Daftar Perintah](#daftar-perintah)
14. [Troubleshooting Operasional](#troubleshooting-operasional)
15. [Riwayat Pembaruan](#riwayat-pembaruan)
16. [Lisensi & Kontributor](#lisensi--kontributor)

---

## Ringkasan Proyek

**VenueConnect Polinela** adalah platform reservasi fasilitas kampus resmi untuk **Politeknik Negeri Lampung** yang menyatukan layanan **peminjaman internal sivitas akademika** (Mahasiswa, Dosen, & Teknisi) serta **penyewaan eksternal masyarakat umum** di bawah pengelolaan Subbagian Rumah Tangga, Badan Layanan Umum (BLU), dan Penjaga Gedung.

Sistem dijalankan dengan arsitektur terpisah antara **Frontend Web (`:3000`)** dan **Backend API (`:3001`)** di balik satu reverse proxy **Nginx + SSL Let's Encrypt**:

- **Anti-Bentrok di Level Database**: Menggunakan constraint PostgreSQL `EXCLUDE USING gist` (`btree_gist`) sehingga dua reservasi pada gedung dan rentang waktu yang sama mustahil tersimpan bersamaan.
- **Alur Berbasis Peran (Multi-Role RBAC)**: Memisahkan kewenangan secara tegas antara Pemohon (`MEMBER`), Pengelola Rumah Tangga (`ADMIN`), Pemberi Persetujuan (`APPROVER`), Verifikator Pembayaran (`PAYMENT_VERIFIER` / BLU), dan Petugas Gedung (`BUILDING_OFFICER`).
- **Pendaftaran `@gmail.com` & Verifikasi Admin**: Pendaftar baru dari seluruh kategori mendaftar dengan email `@gmail.com` dan berkas identitas, lalu ditinjau serta diaktifkan langsung oleh Admin melalui menu **Verifikasi Akun** (`/admin/verifikasi-akun`), sementara akun eksisting tetap berjalan normal.
- **Penyimpanan Berkas Privat & Analitik**: Proposal kegiatan, KTM/identitas, dan bukti transfer disimpan secara privat (disk terproteksi VPS atau bucket S3-compatible), dilengkapi analitik grafik dan ekspor rekap resmi **PDF** & **Excel (`.xlsx`)**.

---

## Pratinjau Antarmuka

<table width="100%">
  <tr>
    <th align="center" width="50%">1. Portal Publik &amp; Pencarian Fasilitas Kampus</th>
    <th align="center" width="50%">2. Panel Pengelola &amp; Persetujuan Operasional</th>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/landing-venueconnect.jpg" alt="Landing Portal VenueConnect Polinela" width="100%" />
    </td>
    <td align="center" width="50%">
      <img src="./docs/assets/role-fixes-2026-11-12/approver-queue.jpg" alt="Panel Antrean & Persetujuan Pengelola VenueConnect Polinela" width="100%" />
    </td>
  </tr>
</table>

---

## Fitur Utama

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="26%">Modul</th>
      <th align="left" width="74%">Kemampuan Utama</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Portal Publik &amp; Katalog</strong></td>
      <td>Pencarian cepat gedung berdasarkan nama/area, tanggal, dan kapasitas; katalog <strong>15 gedung &amp; fasilitas kampus</strong> lengkap dengan spesifikasi, ketentuan pemakaian, dan estimasi tarif resmi BLU.</td>
    </tr>
    <tr>
      <td><strong>Kalender Ketersediaan WIB</strong></td>
      <td>Visualisasi jadwal terpakai dan blokir pemeliharaan berbasis <strong>FullCalendar</strong> (<code>Asia/Jakarta</code>) untuk mencegah bentrok sebelum pengajuan dikirim.</td>
    </tr>
    <tr>
      <td><strong>Pendaftaran &amp; Verifikasi Akun</strong></td>
      <td>Pendaftaran akun baru seluruh kategori menggunakan <code>@gmail.com</code> + unggah berkas identitas (KTM, kartu pegawai, atau KTP/SIM/Paspor), dengan persetujuan dan aktivasi langsung dari menu <strong>Verifikasi Akun</strong> (<code>/admin/verifikasi-akun</code>).</td>
    </tr>
    <tr>
      <td><strong>Pengajuan Terpandu</strong></td>
      <td>Alur pengajuan 3 langkah di <code>/dashboard/ajukan</code>: jalur <strong>Mahasiswa</strong> (gratis, wajib proposal PDF maks. 5 MB), <strong>Dosen/Teknisi</strong> (gratis, persetujuan instansi), dan <strong>Masyarakat Umum</strong> (tarif otomatis BLU + unggah bukti transfer).</td>
    </tr>
    <tr>
      <td><strong>Panel Rumah Tangga &amp; Approver</strong></td>
      <td>Antrean tinjauan berkas (<code>/admin/antrean</code>), persetujuan akhir (<code>/persetujuan</code>), manajemen gedung &amp; blokir jadwal (<code>/admin/gedung</code>), serta penugasan pemegang kunci (<code>/admin/penugasan</code>).</td>
    </tr>
    <tr>
      <td><strong>Verifikasi BLU &amp; Serah Kunci</strong></td>
      <td>Pemeriksaan bukti transfer sewa eksternal oleh BLU (<code>/admin/pembayaran</code>) dengan SLA tinjauan, serta pencatatan check-in/check-out kunci dan kondisi ruang oleh Penjaga Gedung (<code>/admin/handover</code>).</td>
    </tr>
    <tr>
      <td><strong>Analitik &amp; Ekspor Laporan</strong></td>
      <td>Grafik tren pemakaian gedung per minggu/bulan/tahun, statistik trafik website (<code>/admin/trafik</code>), serta ekspor rekap transaksi ke <strong>PDF</strong> siap cetak dan <strong>Excel (<code>.xlsx</code>)</strong> 3 sheet.</td>
    </tr>
  </tbody>
</table>

---

## Arsitektur & Alur Sistem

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

### Arsitektur Deployment & CI/CD

```mermaid
flowchart LR
    subgraph Dev ["CI/CD Pipeline (GitHub)"]
        Repo["GitHub main Branch"]
        CI["GitHub Actions CI (Test, Lint, Build)"]
        CD["GitHub Actions Deploy to VPS (SSH)"]
    end

    subgraph VPS ["VPS Ubuntu Production"]
        Nginx["Nginx Reverse Proxy + SSL Let's Encrypt"]
        FE["Frontend Next.js 16 (:3000 · PM2)"]
        BE["Backend API Next.js 16 (:3001 · PM2)"]
        DB[("PostgreSQL 12+ (btree_gist)")]
        Storage[("Private Storage (Local / S3)")]
        Cron["Cron Job (Expire 5m & Backup 02:00)"]
    end

    User["Browser Pemohon & Operator"] -->|HTTPS 443| Nginx
    Nginx --> FE
    FE -->|Proxy /api/*| BE
    BE -->|Prisma 7 + pg| DB
    BE --> Storage
    Cron --> BE
    Cron -->|pg_dump| DB
    Repo --> CI
    Repo --> CD -->|git pull · build · pm2 reload| VPS
```

---

## Peran Pengguna (RBAC)

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="20%">Peran</th>
      <th align="left" width="16%">Kode Role</th>
      <th align="left" width="22%">Halaman Utama</th>
      <th align="left" width="42%">Kewenangan Inti</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Pengelola Rumah Tangga</strong></td>
      <td><code>ADMIN</code></td>
      <td><code>/admin</code>, <code>/admin/antrean</code>, <code>/admin/verifikasi-akun</code>, <code>/admin/rekap</code></td>
      <td>Verifikasi pendaftaran akun baru, tinjau berkas pengajuan, kelola gedung &amp; penugasan, ekspor rekap PDF/Excel, tutup transaksi selesai.</td>
    </tr>
    <tr>
      <td><strong>Pemberi Persetujuan</strong></td>
      <td><code>APPROVER</code></td>
      <td><code>/persetujuan</code></td>
      <td>Memberikan keputusan persetujuan atau penolakan akhir untuk pengajuan Dosen/Teknisi &amp; Masyarakat Umum.</td>
    </tr>
    <tr>
      <td><strong>Badan Layanan Umum</strong></td>
      <td><code>PAYMENT_VERIFIER</code></td>
      <td><code>/admin/pembayaran</code>, <code>/admin/gedung</code></td>
      <td>Verifikasi atau tolak bukti pembayaran sewa eksternal serta mengelola master tarif sewa BLU.</td>
    </tr>
    <tr>
      <td><strong>Petugas Gedung</strong></td>
      <td><code>BUILDING_OFFICER</code></td>
      <td><code>/admin/handover</code>, <code>/admin/jadwal</code></td>
      <td>Mencatat serah kunci saat check-in dan pengembalian kunci beserta kondisi fasilitas saat check-out.</td>
    </tr>
    <tr>
      <td><strong>Pemohon (Member)</strong></td>
      <td><code>MEMBER</code></td>
      <td><code>/dashboard</code>, <code>/dashboard/ajukan</code></td>
      <td>Cek ketersediaan jadwal, membuat pengajuan internal/sewa, unggah proposal/bukti bayar, dan pantau status.</td>
    </tr>
  </tbody>
</table>

> Daftar akun pengujian lokal tersedia di [AKUN_LOGIN_VENUECONNECT.md](./AKUN_LOGIN_VENUECONNECT.md). Untuk lingkungan produksi, pastikan selalu mengganti kata sandi bawaan atau mem-provision akun admin melalui `npm run admin:provision`.

---

## Struktur Repositori

```text
venueconnect/
├── .github/
│   └── workflows/
│       ├── ci.yml                      # CI otomatis (PostgreSQL service, unit & isolated tests, lint, build)
│       └── deploy.yml                  # CD auto-deploy via SSH ke VPS Ubuntu + PM2 pada push ke main
├── backend/                            # Backend API (Next.js 16 Route Handlers, Better Auth, Prisma 7)
│   ├── prisma/                         # Schema database, 16 migrasi PostgreSQL, & seed master data
│   ├── scripts/                        # Validasi env produksi, pembersihan data dummy, & tes terisolasi
│   ├── src/
│   │   ├── app/api/                    # Endpoint /api/auth/* dan /api/v1/*
│   │   └── server/                     # Domain services, validasi Zod, auth, storage, & generator PDF/Excel
│   └── test/                           # Unit & integration tests (29 test cases)
├── frontend/                           # Frontend Web (Next.js 16 App Router, React 19, TailwindCSS 4)
│   └── src/
│       ├── app/                        # Rute publik, (member)/dashboard/*, dan (operator)/admin/*
│       ├── components/                 # UI primitives, shell layout, auth-form, kalender, & analitik
│       ├── hooks/                      # Custom hooks (useDashboardSession, useSignOut)
│       └── lib/                        # API client, utilitas format, & konfigurasi navigasi RBAC
├── docs/                               # PRD, arsitektur, skema DB, audit, panduan operasional, & screenshots
├── scripts/                            # Utilitas operasional (auto-expire booking, backup, restore drill)
├── deploy/                             # Referensi konfigurasi deployment
├── docker-compose.prod.yml             # Orkestrasi kontainer produksi (opsional)
├── AKUN_LOGIN_VENUECONNECT.md          # Referensi akun pengujian lokal
└── README.md
```

---

## Skema Database & Referensi API

### Ringkasan Tabel Database (PostgreSQL)

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="24%">Tabel / Model</th>
      <th align="left" width="26%">Relasi Utama</th>
      <th align="left" width="50%">Fungsi</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>User</code> &amp; <code>UserRole</code></td>
      <td>N &harr; M <code>Role</code>, 1 &rarr; 1 <code>IdentityVerification</code></td>
      <td>Menyimpan akun pengguna, kategori (<code>MAHASISWA</code>, <code>DOSEN_PEGAWAI</code>, <code>UMUM</code>), status verifikasi, dan peran RBAC.</td>
    </tr>
    <tr>
      <td><code>IdentityVerification</code></td>
      <td>1 &rarr; 1 <code>User</code></td>
      <td>Menyimpan berkas identitas pendaftar baru, kategori yang diminta, status persetujuan Admin, dan catatan pemeriksaan.</td>
    </tr>
    <tr>
      <td><code>Building</code> &amp; <code>Facility</code></td>
      <td>1 &rarr; N <code>Booking</code>, <code>RentalRate</code>, <code>BuildingBlock</code></td>
      <td>Menyimpan katalog 15 gedung kampus, kapasitas, daftar fasilitas, tarif sewa BLU, dan jadwal blokir pemeliharaan.</td>
    </tr>
    <tr>
      <td><code>Booking</code></td>
      <td>N &rarr; 1 <code>User</code>, <code>Building</code></td>
      <td>Menyimpan transaksi peminjaman/penyewaan dengan constraint PostgreSQL <code>btree_gist</code> anti-double-booking.</td>
    </tr>
    <tr>
      <td><code>Payment</code> &amp; <code>KeyHandover</code></td>
      <td>N &rarr; 1 <code>Booking</code></td>
      <td>Mencatat bukti bayar sewa BLU, status verifikasi pembayaran, serta serah-terima dan pengembalian kunci gedung.</td>
    </tr>
    <tr>
      <td><code>AuditEvent</code> &amp; <code>Notification</code></td>
      <td>N &rarr; 1 <code>User</code></td>
      <td>Mencatat jejak audit setiap aksi operator dan mengirimkan notifikasi real-time lintas peran.</td>
    </tr>
  </tbody>
</table>

### Referensi REST API Endpoints

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="14%">Method</th>
      <th align="left" width="36%">Endpoint</th>
      <th align="left" width="50%">Deskripsi</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><code>POST</code></td><td><code>/api/auth/sign-in/email</code></td><td>Login pengguna menggunakan Better Auth session cookie.</td></tr>
    <tr><td><code>POST</code></td><td><code>/api/v1/registrations</code></td><td>Pendaftaran akun baru (<code>@gmail.com</code>) beserta unggah berkas identitas privat.</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/me</code></td><td>Mengambil profil, role aktif, dan kategori akun pengguna yang sedang login.</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/service-info</code></td><td>Status kesiapan layanan (<code>identityOpen</code>, <code>rentalOpen</code>), kontak, dan info rekening BLU.</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/buildings</code></td><td>Daftar seluruh gedung aktif beserta fasilitas, kapasitas, dan tarif sewa.</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/buildings/:slug/availability</code></td><td>Cek ketersediaan jadwal &amp; blokir pemeliharaan gedung secara real-time.</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/buildings/:slug/quote</code></td><td>Kalkulasi estimasi tarif sewa resmi BLU berdasarkan durasi kegiatan.</td></tr>
    <tr><td><code>POST</code></td><td><code>/api/v1/bookings</code></td><td>Membuat pengajuan peminjaman internal atau penyewaan eksternal baru.</td></tr>
    <tr><td><code>POST</code></td><td><code>/api/v1/bookings/:id/documents</code></td><td>Unggah proposal PDF / dokumen pendukung (maks. 5 MB).</td></tr>
    <tr><td><code>POST</code></td><td><code>/api/v1/bookings/:id/payment-proof</code></td><td>Unggah bukti transfer pembayaran sewa BLU oleh masyarakat umum.</td></tr>
    <tr><td><code>GET/POST</code></td><td><code>/api/v1/admin/identity-verifications</code></td><td>Antrean &amp; keputusan persetujuan pendaftaran akun baru oleh Admin.</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/admin/bookings/summary</code></td><td>Ringkasan operasional &amp; data grafik analitik (<code>?mode=analytics</code>).</td></tr>
    <tr><td><code>GET</code></td><td><code>/api/v1/admin/bookings/recap</code></td><td>Ekspor laporan rekap transaksi format <strong>PDF</strong> dan <strong>Excel (<code>.xlsx</code>)</strong>.</td></tr>
    <tr><td><code>POST</code></td><td><code>/api/v1/payments/:id/verify</code></td><td>Verifikasi atau penolakan bukti bayar sewa eksternal oleh BLU.</td></tr>
    <tr><td><code>POST</code></td><td><code>/api/v1/bookings/:id/checkin</code></td><td>Pencatatan serah-terima (<code>checkin</code>) dan pengembalian kunci (<code>checkout</code>).</td></tr>
  </tbody>
</table>

---

## Katalog 15 Gedung & Fasilitas Kampus

Seluruh 15 gedung dan ruang resmi Politeknik Negeri Lampung telah terdata di dalam sistem dengan slug unik:

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="28%">Kategori</th>
      <th align="left" width="42%">Nama Gedung / Ruang</th>
      <th align="left" width="30%">Slug API</th>
    </tr>
  </thead>
  <tbody>
    <tr><td rowspan="4"><strong>Gedung Utama &amp; Serbaguna</strong></td><td>Gedung GSG</td><td><code>gedung-gsg</code></td></tr>
    <tr><td>Gedung Sakura</td><td><code>gedung-sakura</code></td></tr>
    <tr><td>Gedung CB</td><td><code>gedung-cb</code></td></tr>
    <tr><td>Gedung QB</td><td><code>gedung-qb</code></td></tr>
    <tr><td rowspan="3"><strong>Ruang Seminar &amp; Sidang</strong></td><td>Ruang Sidang Utama</td><td><code>ruang-sidang-utama</code></td></tr>
    <tr><td>Ruang Seminar Gedung Q</td><td><code>ruang-seminar-gedung-q</code></td></tr>
    <tr><td>Ruang Seminar Gedung S</td><td><code>ruang-seminar-gedung-s</code></td></tr>
    <tr><td rowspan="4"><strong>Ruang Rapat</strong></td><td>Ruang Rapat Gedung A (kapasitas 20)</td><td><code>ruang-rapat-gedung-a</code></td></tr>
    <tr><td>Ruang Rapat Gedung H (kapasitas 50)</td><td><code>ruang-rapat-gedung-h</code></td></tr>
    <tr><td>Ruang Rapat Gedung KHD (kapasitas 20)</td><td><code>ruang-rapat-gedung-khd</code></td></tr>
    <tr><td>Ruang Rapat Gedung Seroja (kapasitas 20)</td><td><code>ruang-rapat-gedung-seroja</code></td></tr>
    <tr><td rowspan="4"><strong>Laboratorium &amp; Ruang Kelas</strong></td><td>Laboratorium Komputer</td><td><code>laboratorium-komputer</code></td></tr>
    <tr><td>Laboratorium Teknologi Hasil Pertanian</td><td><code>laboratorium-teknologi-hasil-pertanian</code></td></tr>
    <tr><td>Smartroom Class</td><td><code>smartroom-class</code></td></tr>
    <tr><td>Ruang Kelas Biasa</td><td><code>ruang-kelas-biasa</code></td></tr>
  </tbody>
</table>

---

## Instalasi & Menjalankan Lokal

### 1. Prasyarat
- **Node.js** `v22.12+`
- **PostgreSQL** `v12+` dengan ekstensi `btree_gist`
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
npm run db:deploy        # Terapkan seluruh migrasi Prisma
npm run db:seed          # Muat data master 15 gedung, tarif, dan akun pengembangan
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

## Variabel Lingkungan

### Backend (`backend/.env`)

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="32%">Variabel</th>
      <th align="center" width="10%">Wajib</th>
      <th align="left" width="58%">Deskripsi</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><code>DATABASE_URL</code></td><td align="center">Ya</td><td>Connection string PostgreSQL (<code>postgresql://user:pass@host:5432/db?schema=public</code>).</td></tr>
    <tr><td><code>BETTER_AUTH_URL</code></td><td align="center">Ya</td><td>Origin publik aplikasi (produksi wajib HTTPS, mis. <code>https://veneuconnect.web.id/</code>).</td></tr>
    <tr><td><code>BETTER_AUTH_SECRET</code></td><td align="center">Ya</td><td>Kunci rahasia acak minimal 32 karakter untuk penandatanganan sesi.</td></tr>
    <tr><td><code>JOB_SECRET</code></td><td align="center">Ya</td><td>Kunci rahasia acak minimal 32 karakter untuk cron job internal (<code>booking:expire</code>).</td></tr>
    <tr><td><code>APP_TIME_ZONE</code></td><td align="center">Ya</td><td>Zona waktu operasional &amp; batas kalender analitik (default: <code>Asia/Jakarta</code>).</td></tr>
    <tr><td><code>STORAGE_PROVIDER</code></td><td align="center">Ya</td><td>Penyimpanan berkas privat: <code>s3</code> (Cloudflare R2 / S3) atau <code>local</code>.</td></tr>
    <tr><td><code>SERVICE_CONTACT_EMAIL</code>, <code>SERVICE_HOURS</code>, <code>SERVICE_DATA_RETENTION_POLICY</code>, <code>SERVICE_POLICY_REFERENCE</code></td><td align="center">Produksi</td><td>Wajib diisi di produksi agar <code>identityOpen: true</code> dan pendaftaran akun baru terbuka.</td></tr>
    <tr><td><code>PUBLIC_RENTAL_OPEN</code>, <code>PAYMENT_BANK_NAME</code>, <code>PAYMENT_ACCOUNT_NAME</code>, <code>PAYMENT_ACCOUNT_NUMBER</code>, <code>SERVICE_CANCELLATION_POLICY</code>, <code>SERVICE_REFUND_POLICY</code></td><td align="center">Opsional</td><td>Diperlukan untuk membuka pengajuan sewa publik BLU (<code>rentalOpen: true</code>) di produksi.</td></tr>
    <tr><td><code>SMTP_HOST</code> / <code>PORT</code> / <code>USER</code> / <code>PASSWORD</code> / <code>FROM</code></td><td align="center">Opsional</td><td>Konfigurasi SMTP untuk email verifikasi &amp; reset kata sandi.</td></tr>
    <tr><td><code>ALLOW_LOCAL_STORAGE</code> / <code>ALLOW_NO_SMTP</code></td><td align="center">Opsional</td><td>Flag opt-in eksplisit jika deploy single-VPS tanpa S3 atau SMTP.</td></tr>
  </tbody>
</table>

### Frontend (`frontend/.env`)

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="32%">Variabel</th>
      <th align="center" width="10%">Wajib</th>
      <th align="left" width="58%">Deskripsi</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><code>BACKEND_API_ORIGIN</code></td><td align="center">Ya</td><td>Alamat internal backend API (default: <code>http://127.0.0.1:3001</code>).</td></tr>
    <tr><td><code>NEXT_PUBLIC_APP_TIME_ZONE</code></td><td align="center">Opsional</td><td>Zona waktu tampilan frontend (default: <code>Asia/Jakarta</code>).</td></tr>
  </tbody>
</table>

---

## Panduan Deployment (VPS Ubuntu + Nginx + PM2 + CI/CD)

Arsitektur produksi aktif berjalan pada **VPS Ubuntu** (**PostgreSQL + Backend + Frontend + Nginx + SSL Certbot + PM2**) dengan **Auto-Deploy GitHub Actions**:

1. **Siapkan Database PostgreSQL**:
   ```bash
   sudo -u postgres psql -c "CREATE USER venueconnect WITH PASSWORD 'PASSWORD_KUAT';"
   sudo -u postgres psql -c "CREATE DATABASE venueconnect_db OWNER venueconnect;"
   sudo -u postgres psql -d venueconnect_db -c 'CREATE EXTENSION IF NOT EXISTS "btree_gist";'
   ```
2. **Build Backend & Frontend**:
   ```bash
   cd /var/www/venueconnect/backend
   npm ci && npm run db:generate && npm run db:deploy && npm run build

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
   - Terbitkan sertifikat HTTPS otomatis dengan `certbot --nginx -d domain-anda.com --redirect`.
5. **Aktifkan Auto-Deploy CI/CD (`.github/workflows/deploy.yml`)**:
   - Tambahkan GitHub Secrets di **Settings &rarr; Secrets and variables &rarr; Actions**: `VPS_HOST`, `VPS_USER`, dan `VPS_SSH_KEY` (opsional: `VPS_PORT`, `VPS_APP_DIR`).
   - Setiap `git push origin main` akan otomatis menjalankan `git pull`, build backend & frontend, migrasi Prisma, dan reload PM2 di VPS.
6. **Jadwalkan Cron Job Operasional**:
   - Auto-expire booking kadaluwarsa setiap 5 menit (`npm run booking:expire`).
   - Backup database harian `pg_dump` pukul `02:00` dengan retensi 14 hari.

---

## Keamanan & Privasi

1. **Proteksi Berkas Privat**: Proposal kegiatan, dokumen identitas (KTM/KTP), dan bukti pembayaran tidak pernah disimpan di folder `public/`, melainkan diakses melalui endpoint API terautentikasi sesuai peran dengan header `Cache-Control: no-store`.
2. **Validasi Konfigurasi Produksi**: Skrip `scripts/validate-production-env.mjs` otomatis memverifikasi kekuatan secret, URL HTTPS, koneksi database, dan konfigurasi storage sebelum server produksi dinyalakan.
3. **Cookie Sesi Aman**: Pada origin `https://`, Better Auth otomatis mengaktifkan flag `Secure` dan `HttpOnly` serta rate limiting berbasis database.
4. **Integritas Jadwal & Audit Trail**: Constraint `btree_gist` mencegah double-booking pada level database, dan setiap keputusan operator tercatat permanen dalam `AuditEvent`.

---

## Daftar Perintah

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="16%">Folder</th>
      <th align="left" width="38%">Perintah</th>
      <th align="left" width="46%">Deskripsi</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><code>backend/</code></td><td><code>npm run dev</code></td><td>Menjalankan server backend development pada port <code>3001</code>.</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm run build</code></td><td>Membuat production build backend Next.js.</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm start</code></td><td>Validasi env produksi lalu menjalankan server backend (<code>:3001</code>).</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm run db:deploy</code></td><td>Menerapkan migrasi Prisma ke PostgreSQL.</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm run db:seed</code></td><td>Memuat data master 15 gedung, tarif, dan akun pengembangan.</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm run booking:expire</code></td><td>Menjalankan pembersihan/kadaluwarsa otomatis pengajuan lewat tenggat.</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm run test:unit</code></td><td>Menjalankan seluruh suite unit test backend (29 test).</td></tr>
    <tr><td><code>backend/</code></td><td><code>npm run lint</code></td><td>Memeriksa standar kode backend dengan ESLint.</td></tr>
    <tr><td><code>frontend/</code></td><td><code>npm run dev</code></td><td>Menjalankan frontend development server (Turbopack) di port <code>3000</code>.</td></tr>
    <tr><td><code>frontend/</code></td><td><code>npm run build</code></td><td>Membuat production build frontend teroptimasi.</td></tr>
    <tr><td><code>frontend/</code></td><td><code>npm start</code></td><td>Menjalankan server produksi frontend di port <code>3000</code>.</td></tr>
    <tr><td><code>frontend/</code></td><td><code>npm run lint</code></td><td>Memeriksa standar kode frontend dengan ESLint.</td></tr>
  </tbody>
</table>

---

## Troubleshooting Operasional

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="34%">Kendala</th>
      <th align="left" width="66%">Solusi Cepat</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Pendaftaran ditolak: <em>"Pendaftaran dengan berkas identitas belum dibuka"</em></td>
      <td>Pastikan <code>SERVICE_CONTACT_EMAIL</code>, <code>SERVICE_HOURS</code>, <code>SERVICE_DATA_RETENTION_POLICY</code>, dan <code>SERVICE_POLICY_REFERENCE</code> terisi di <code>backend/.env</code> VPS lalu reload PM2 (<code>--update-env</code>) hingga <code>/api/v1/service-info</code> mengembalikan <code>"identityOpen": true</code>.</td>
    </tr>
    <tr>
      <td>Banner <em>"Pengajuan sewa publik belum dibuka"</em> pada akun Masyarakat Umum</td>
      <td>Isi data rekening resmi BLU (<code>PAYMENT_BANK_NAME</code>, <code>PAYMENT_ACCOUNT_NAME</code>, <code>PAYMENT_ACCOUNT_NUMBER</code>), kebijakan pembatalan/refund, serta set <code>PUBLIC_RENTAL_OPEN="true"</code> di <code>backend/.env</code>, lalu reload PM2.</td>
    </tr>
    <tr>
      <td>GitHub Actions Deploy gagal dengan <code>Load key ... error in libcrypto</code></td>
      <td>Pastikan secret <code>VPS_SSH_KEY</code> berisi <strong>private key penuh</strong> dari <code>cat ~/.ssh/github_deploy</code> (dari <code>-----BEGIN OPENSSH PRIVATE KEY-----</code> hingga <code>-----END OPENSSH PRIVATE KEY-----</code>), bukan file <code>.pub</code>.</td>
    </tr>
    <tr>
      <td>Migrasi PostgreSQL gagal pada constraint jadwal</td>
      <td>Aktifkan ekstensi <code>btree_gist</code> di database target: <code>CREATE EXTENSION IF NOT EXISTS "btree_gist";</code> lalu jalankan ulang <code>npm run db:deploy</code>.</td>
    </tr>
  </tbody>
</table>

---

## Riwayat Pembaruan

<table width="100%">
  <thead>
    <tr>
      <th align="left" width="22%">Tanggal</th>
      <th align="left" width="78%">Ringkasan Perubahan</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>2–7 Des 2026</strong></td>
      <td>
        Ketentuan pendaftaran akun baru seluruh kategori wajib <code>@gmail.com</code> (akun lama tetap aman); penambahan menu khusus <strong>Verifikasi Akun</strong> (<code>/admin/verifikasi-akun</code>) untuk persetujuan &amp; aktivasi akun oleh Admin; penyederhanaan teks form Login &amp; Daftar; perbaikan UX <em>role hydration flash</em>, race condition logout SWR, dan warning transisi SPA; serta penambahan auto-deploy CI/CD GitHub Actions (<code>.github/workflows/deploy.yml</code>) ke VPS.
      </td>
    </tr>
    <tr>
      <td><strong>Nov 2026</strong></td>
      <td>
        Deploy produksi HTTPS di <code>veneuconnect.web.id</code> (SSL Let's Encrypt, PM2, PostgreSQL, cron auto-expire &amp; backup); modul <strong>Analitik &amp; Rekap PDF/Excel</strong> (<code>/admin/rekap</code>); restrukturisasi sidebar operator (<code>/admin/antrean</code>, <code>/admin/trafik</code>); penugasan pemegang kunci 2 tab (<code>/admin/penugasan</code>); serta audit keamanan zero vulnerabilities.
      </td>
    </tr>
  </tbody>
</table>

---

## Lisensi & Kontributor

- **Pengembang & Hak Cipta**: [tegokkk](https://github.com/tegokkk)
- **Proyek**: VenueConnect — Politeknik Negeri Lampung
- Dikembangkan untuk mendukung tata kelola peminjaman internal dan penyewaan fasilitas kampus Politeknik Negeri Lampung secara transparan dan terdokumentasi.

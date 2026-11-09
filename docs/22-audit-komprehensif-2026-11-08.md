# Laporan Audit Komprehensif Sistem & UI/UX VenueConnect Polinela

**Tanggal Pelaksanaan:** 8 November 2026  
**Peran Auditor:** Software Architect, Full-Stack Engineer, Security Reviewer, UI/UX Auditor  
**Konteks Repositori:** `d:\PEOJECTTTTTTT\PUM`  
**Prinsip Verifikasi:** Pengujian statis dan dinamis berbasis kode aktual tanpa spekulasi (_Truth-in-Code_).

## Ringkasan Eksekutif (Executive Summary)

Sistem VenueConnect Polinela telah diuji secara mendalam dari lapisan basis data, logika bisnis backend, integrasi API, keamanan berkas, hingga antarmuka pengguna frontend (Next.js 16.4.1 App Router, React 19, Tailwind CSS v4).

### Status Kesehatan Sistem Terverifikasi:

- **Pengujian Unit Backend:** **9/9 lulus (100%)** via `node --test test/*.test.js`.
- **Pengujian Laju Permintaan (Rate-Limit):** **Lulus** (`test/assistant-rate-limit.dev.mjs`), database-backed shared sliding window terverifikasi.
- **Pengujian Kedaluwarsa & Pelepasan Slot (Expiry):** **Lulus** (`test/booking-expiry.dev.mjs`), transaksi atomik dan idempoten.
- **Pengujian Autentikasi Terisolasi:** **Lulus** (`scripts/verify-auth-isolated.mjs`), 11 skenario auth lolos tanpa kegagalan.
- **Skema Database:** **13 migrasi aktif**, tersinkronisasi penuh dengan PostgreSQL.
- **Type Safety Frontend:** `npx tsc --noEmit` menghasilkan **0 error**.
- **Kualitas Kode (Linting):**
  - Backend: **0 error, 0 warning**
  - Frontend: **0 error, 1 warning** (peringatan minor tag `<img>` pada file demo tak terpakai).
- **Kompilasi Produksi (Production Build):**
  - Frontend: **32/32 rute sukses terkompilasi** (SSG & Partial Prerendering).
  - Backend: **24 modul route handlers sukses terkompilasi**.
- **Keamanan Dependensi:** **0 vulnerabilities** pada `npm audit` di frontend dan backend.

---

## A. Ringkasan Kondisi Proyek

VenueConnect Polinela melayani dua jalur operasional fasilitas kampus:

1. **Peminjaman Internal Civitas:** Ditujukan bagi mahasiswa, dosen, dan unit kerja Polinela. Bebas biaya sewa, wajib menyertakan proposal/surat izin PDF (maks. 5 MB) dengan verifikasi Subbagian Rumah Tangga.
2. **Penyewaan Umum (Komersial):** Ditujukan bagi pihak eksternal, instansi, atau masyarakat umum. Dikenakan tarif sewa resmi per jam/hari/acara dengan alur persetujuan, tagihan berjangka (_payment hold_), dan verifikasi transfer bank.

### Matriks Stack Teknologi:

- **Backend:** Next.js Route Handlers (port 3001), Prisma ORM 7.10.0, `@prisma/adapter-pg`, Better-Auth 1.7.15, Zod 4.6, Google AI SDK.
- **Frontend:** Next.js 16.4.1 (port 3000, Turbopack enabled), React 19.3.0, Tailwind CSS v4, Lucide React, Temporal Polyfill (`@js-temporal/polyfill`).
- **Basis Data:** PostgreSQL 15+ dengan ekstensi zona waktu UTC (`Timestamptz`).
- **Penyimpanan Berkas:** Abstraksi storage ganda (Local private storage untuk development; S3 SSE-AES256 untuk produksi).

---

## B. Peta Arsitektur dan Alur Data

### 1. Diagram Alur Hubungan Modul

```mermaid
flowchart TD
    subgraph ClientLayer["Frontend Client (Next.js 16 + React 19 + Tailwind v4)"]
        UI_Pub["Halaman Publik<br/>(/, /gedung, /jadwal, /prosedur, /bantuan)"]
        UI_Mem["Portal Pemohon<br/>(/(member)/dashboard, /pengajuan/baru)"]
        UI_Op["Ruang Kerja Operator<br/>(/(operator)/admin/*)"]
        API_Client["API Client<br/>(src/lib/api-client.js)"]
    end

    subgraph ProxyLayer["Next.js Rewrite Proxy"]
        Rewrite["/api/v1/* & /api/auth/*<br/>Proxy ke BACKEND_API_ORIGIN (:3001)"]
    end

    subgraph BackendLayer["Backend Application Services"]
        AuthMid["Auth & Session Resolver<br/>(better-auth + session.js)"]
        Guard["PII Privacy Guard & Rate Limiter<br/>(assistant-guard.js)"]
        BService["Booking Service<br/>(Concurrency, Idempotency, Status Machine)"]
        PService["Payment Service<br/>(Magic Byte Check, Proof Verification)"]
        HService["Usage & Handover Service<br/>(Checklist Fisik & Kunci)"]
    end

    subgraph StorageLayer["Data & Persistence"]
        PG[(PostgreSQL 15+ via Prisma Adapter)]
        FS["Encrypted Opaque Private Storage<br/>(5 MB PDF / Images)"]
    end

    UI_Pub --> API_Client
    UI_Mem --> API_Client
    UI_Op --> API_Client
    API_Client --> Rewrite
    Rewrite --> AuthMid
    AuthMid --> BService
    AuthMid --> PService
    AuthMid --> HService
    UI_Pub -.-> Guard
    Guard --> BService
    BService --> PG
    PService --> PG
    PService --> FS
    HService --> PG
```

### 2. Alur Pengguna End-to-End

```mermaid
sequenceDiagram
    autonumber
    actor User as Pemohon (Civitas/Umum)
    participant UI as Frontend App
    participant API as Backend Route Handler
    participant Lock as Availability & Locking
    participant DB as PostgreSQL Database
    participant Op as Petugas Rumah Tangga

    User->>UI: Pilih Gedung & Jadwal Acara
    UI->>API: GET /api/v1/availability?buildingId=...
    API->>DB: Query Confirmed/Locked Slots
    DB-->>UI: Data Slot Kosong / Terisi (WIB)
    User->>UI: Submit Wizard & Unggah Berkas
    UI->>API: POST /api/v1/bookings (dengan requestKey)
    API->>Lock: SELECT "id" FROM "Building" WHERE id = ... FOR UPDATE
    Lock-->>API: Row Lock Acquired (Serial Concurrency)
    API->>DB: Validasi Overlap & Simpan Status DRAFT/SUBMITTED
    DB-->>UI: 201 Created (Public Reference UUID)
    Op->>UI: Review Dokumen di /persetujuan
    Op->>API: POST /api/v1/bookings/[id]/approve
    alt Peminjaman Civitas
        API->>DB: Status -> CONFIRMED (Bebas Biaya)
    else Penyewaan Umum
        API->>DB: Status -> AWAITING_PAYMENT (paymentDueAt Terkunci)
        User->>UI: Unggah Bukti Transfer
        UI->>API: POST /api/v1/payments/[id]/proof (Magic Byte Check)
        Op->>API: POST /api/v1/payments/[id]/verify
        API->>DB: Status -> CONFIRMED
    end
```

---

## C. Status Fitur Utama & Bukti Verifikasi

| Modul Fitur                       | Status Fungsional | Bukti Kode & Verifikasi                                                                                                                                |
| :-------------------------------- | :---------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Katalog & Filter Fasilitas**    |     **Penuh**     | SSR pada `frontend/src/app/gedung/page.js`; filter multi-parameter (kata kunci, tanggal, kapasitas minimum) berjalan konsisten.                        |
| **Kalender Jadwal (WIB)**         |     **Penuh**     | `fullscreen-calendar.tsx` & `availability-calendar.js`; zona waktu Asia/Jakarta terkunci via `temporal-polyfill`; 0px horizontal overflow pada 375 px. |
| **Pencegahan Double-Booking**     |     **Penuh**     | Transaksi atomik Prisma dengan pessimistic row lock `SELECT "id" FROM "Building" WHERE "id" = ${buildingId} FOR UPDATE` (`locks.js:5`).                |
| **Idempotensi Pengajuan**         |     **Penuh**     | Pengiriman `requestKey` klien dicocokkan dengan SHA-256 `requestHash` (`booking.service.js:109`), mencegah entri ganda saat jaringan tidak stabil.     |
| **Autentikasi & Otorisasi Sesi**  |     **Penuh**     | Better-Auth dengan adapter Prisma; cookie HttpOnly same-origin; role ADMIN dikunci pada unit `SUBBAGIAN_RUMAH_TANGGA`.                                 |
| **Validasi & Integritas Dokumen** |     **Penuh**     | Validasi ukuran maks. 5 MB dan pengecekan biner header file (magic bytes `%PDF-`, PNG, JPEG) sebelum penyimpanan (`payment-proof.validation.js`).      |
| **Sensor Privasi AI (PII Guard)** |     **Penuh**     | `assistant-guard.js` memfilter data identitas pribadi (NPM, NIP, NIK, nomor HP, email) dengan normalisasi Unicode NFKC; dual-tier limiter aktif.       |
| **Panduan Prosedur Resmi**        |     **Penuh**     | Halaman `/prosedur` merinci alur peminjaman civitas Polinela dan penyewaan umum lengkap dengan FAQ akordeon interaktif.                                |
| **Manajemen Fasilitas & Tarif**   |     **Penuh**     | Panel terpadu di `/admin/gedung` mencakup Fasilitas Pendukung, Blokir Jadwal Pemeliharaan, Tarif Sewa, dan Riwayat Penggunaan.                         |

---

## D. Tabel Temuan Masalah

| Prioritas | Area                            | Masalah                                                                                             | Bukti / Lokasi File                                                                           | Dampak                                                                                               | Rekomendasi Solusi                                                                                     |
| :-------: | :------------------------------ | :-------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
|  **P1**   | **Backend / Auth**              | Penamaan `getDevelopmentSession` tidak merefleksikan fungsinya yang juga memvalidasi sesi produksi. | `backend/src/server/auth/development-session.js:8`                                            | Menimbulkan kerancuan arsitektural dan berpotensi disalahartikan sebagai kode development sementara. | Ganti nama file menjadi `session.js` dan ekspor fungsi sebagai `resolveSession` atau `requireSession`. |
|  **P2**   | **Frontend / Cleanliness**      | Komponen eksperimental/demo lama tidak terpakai dan menghasilkan peringatan linter.                 | `frontend/src/components/ui/perspective-tunnel-hero.tsx:469`, `demo.tsx`, `thinking-orbs.tsx` | Memperbesar ukuran bundle proyek dan memicu lint warning `no-img-element`.                           | Hapus file demo dan tunnel hero lama yang tidak diimpor di rute manapun.                               |
|  **P2**   | **Frontend / Operator Routing** | File panel pembayaran ganda yang tidak digunakan di folder modul gedung.                            | `frontend/src/app/(operator)/admin/gedung/payment-panel.js`                                   | Redundansi kode; verifikasi pembayaran sudah memiliki modul terpisah di `/admin/pembayaran`.         | Hapus `payment-panel.js` dari folder `admin/gedung/`.                                                  |
|  **P3**   | **Frontend / Konfigurasi**      | Domain `images.unsplash.com` masih terdaftar di `remotePatterns`.                                   | `frontend/next.config.mjs:14-19`                                                              | Bertentangan dengan aturan integritas data institusi (seluruh foto wajib aset kampus asli).          | Hapus entri `images.unsplash.com` dari `next.config.mjs`.                                              |
|  **P3**   | **Frontend / State Caching**    | Pengambilan data dashboard masih berbasis `useEffect` tanpa caching memori di browser.              | `frontend/src/app/(member)/dashboard/member-bookings.js:24`                                   | Melakukan fetch ulang setiap kali pengguna berpindah tab navigasi.                                   | Terapkan SWR atau cache tags Next.js untuk mempercepat transisi antarhalaman.                          |

---

## E. Evaluasi UI/UX & Aksesibilitas

### 1. Halaman Beranda (`/`)

- **Bahasa Desain Editorial:** Mengadopsi komposisi bersih dengan hero arsitektural kampus, floating search dock terintegrasi, kartu gedung berbasis foto real estat, dan dark panorama panel.
- **Tipografi & Kontras:** Teks judul `#17191B` pada latar `#F4F5F2` / `#FFFFFF` menghasilkan rasio kontras > 12:1 (melebihi standar WCAG AAA 7:1).
- **Responsivitas:** Field pencarian melayang menyusut rapi pada layar 375 px menjadi tumpukan vertikal tanpa tabrakan elemen.

### 2. Kalender Ketersediaan (`/jadwal`)

- **Adaptasi Mobile:** Padding sel hari diringkas menjadi `px-0.5 py-1` pada breakpoint ponsel, menghilangkan horizontal scroll secara total.
- **Aksesibilitas Pembaca Layar:** Setiap tanggal mengumumkan status keterisian secara verbal (misal: _"Senin, 2 Februari 2026, 2 kegiatan terjadwal"_). Elemen dekoratif mini tanggal dipasangi `aria-hidden="true"`.

### 3. Wizard Pengajuan (`/pinjam/[slug]`)

- **Alur Bertahap:** 3 langkah terstruktur (Identitas Pemohon $\to$ Waktu & Rincian Acara $\to$ Unggah Dokumen / Konfirmasi Tarif).
- **Penanganan Konflik:** Saat terjadi status 409 (jadwal baru saja diambil pihak lain), formulir mempertahankan seluruh isian teks pemohon dan hanya meminta penyesuaian waktu.
- **Geometri Tombol:** Seluruh elemen interaktif menerapkan bentuk kapsul (`rounded-full`) dengan tinggi sentuh minimum `min-h-11` (44 px) sesuai standar Fitts' Law dan WCAG 2.2.

### 4. Ruang Kerja Operator (`/(operator)/admin/*`)

- **Kejelasan Status Akses:** Sesi yang tidak memiliki hak akses (401/403) menampilkan kartu otorisasi eksplisit _"Akses Pengelola Diperlukan"_ dengan tombol masuk, tanpa merender formulir kosong atau pesan keliru.

---

## F. Rencana Perbaikan Berurutan (Roadmap Prioritas)

```mermaid
flowchart LR
    Step1["Tahap 1 (P1)<br/>Refactor Session Resolver<br/>(development-session.js -> session.js)"]
    Step2["Tahap 2 (P2)<br/>Pembersihan Dead Code<br/>(Hapus demo.tsx & payment-panel.js)"]
    Step3["Tahap 3 (P3)<br/>Sanitasi Konfigurasi<br/>(Hapus Unsplash dari next.config)"]
    Step4["Tahap 4 (P3)<br/>Optimasi Client Cache<br/>(SWR / Cache Revalidation)"]

    Step1 --> Step2 --> Step3 --> Step4
```

1. **Tahap 1 (P1 — Kejelasan Arsitektur):**
   - Refactor `backend/src/server/auth/development-session.js` menjadi `session.js`.
   - Ubah penamaan fungsi menjadi `resolveSession(request, roles)` dan sesuaikan seluruh rute API terkait.
2. **Tahap 2 (P2 — Kebersihan Kode):**
   - Hapus komponen demo dan eksperimental yang terbengkalai di `frontend/src/components/ui/`.
   - Hapus `frontend/src/app/(operator)/admin/gedung/payment-panel.js`.
   - Verifikasi ulang `npm run lint` untuk mencapai 0 error dan 0 warning.
3. **Tahap 3 (P3 — Konfigurasi Produksi):**
   - Bersihkan domain `images.unsplash.com` dari `frontend/next.config.mjs`.
4. **Tahap 4 (P3 — Kecepatan Respon UI):**
   - Tambahkan _stale-while-revalidate_ pada dashboard pemohon dan operator untuk pengalaman navigasi yang lebih instan.

## G. Bagian yang Belum Terverifikasi & Rekomendasi Uji Lanjutan

1. **Integrasi Server SMTP Polinela Nyata:**
   - Saat ini pengujian email menggunakan mock ESMTP pada script isolasi. Diperlukan pengetesan dengan server email resmi kampus untuk verifikasi reputasi domain SPF/DKIM agar notifikasi tidak masuk spam.
2. **Koneksi Object Storage S3 Produksi:**
   - Pengujian berkas saat ini memanfaatkan private disk storage lokal. Diperlukan uji koneksi bucket S3/MinIO institusi saat fase deployment staging.
3. **Uji Beban Konkurensi Tinggi (Stress Testing):**
   - Disarankan melakukan simulasi penembakan 100 permohonan paralel serentak menggunakan alat uji beban (k6/autocannon) untuk mengukur latensi connection pool database PostgreSQL.

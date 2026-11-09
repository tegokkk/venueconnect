# Trafik website di Dashboard Admin

Panel **Trafik Website** berada setelah antrean pengajuan di `/admin`. Data berasal dari kunjungan halaman publik, bukan jumlah akun atau transaksi. Tidak ada data contoh yang dimasukkan ke database aplikasi.

## Metrik dan cakupan

- **Tampilan halaman (pageviews):** satu pembukaan halaman publik yang terukur. Navigasi SPA dan refresh dihitung; re-render React, Strict Mode, perubahan query/hash, serta pengiriman ulang event yang sama tidak menambah hitungan.
- **Sesi kunjungan:** jumlah ID sesi berbeda yang aktif pada periode terpilih. Sesi baru dibuat setelah 30 menit tanpa navigasi publik yang tercatat. ID dibagikan antar-tab melalui localStorage; Web Locks menyelaraskan pembaruannya pada browser yang mendukungnya.
- **Pengunjung unik:** jumlah ID browser anonim berbeda pada periode tersebut. Identitas disimpan maksimal 90 hari, tidak terkait akun. Browser/perangkat berbeda, mode privat, atau penghapusan localStorage dapat menghitung orang yang sama lagi. Total unik suatu periode bukan penjumlahan unik harian.
- Halaman terukur: `/`, `/gedung`, `/gedung/[slug]`, `/jadwal`, `/prosedur`, `/bantuan`. Seluruh detail gedung digabungkan dalam satu kelompok. Halaman autentikasi, akun, admin, formulir pengajuan privat, API, demo, dan path lain tidak dicatat.
- Path dikirim dalam bentuk daftar yang diizinkan. Query string, hash, slug detail, URL referrer, token, email, alamat IP, dan user-agent tidak disimpan dalam tabel analytics.

Tracking dilewati saat localStorage tidak tersedia, pengguna mengaktifkan Do Not Track/Global Privacy Control, `navigator.webdriver` aktif, atau `venueconnect:traffic:opt-out` bernilai `1` di localStorage. Server juga mengecualikan user-agent otomatis yang dikenali dan request berheader `x-analytics-test: 1`. Ini penyaringan dasar, bukan jaminan bebas bot. Gangguan jaringan, pemblokir tracking, serta trafik yang terkena batas laju tidak terukur. Kegagalan tracking tidak menghambat halaman publik.

## Periode dan ketersediaan data

Filter tersedia untuk hari ini, 7 hari terakhir, 30 hari terakhir, dan tanggal khusus maksimal 90 hari. Rentang harian memakai zona waktu backend `APP_TIME_ZONE`, default `Asia/Jakarta`, mengikuti baseline WIB project. Set nilainya sama dengan `NEXT_PUBLIC_APP_TIME_ZONE` jika zona waktu frontend diubah.

Waktu event ditetapkan server. Tanggal akhir termasuk dalam filter, dengan batas waktu eksklusif tengah malam berikutnya; hari yang sedang berjalan dibatasi waktu laporan dibuat. Grafik satu hari memakai bucket jam, periode lebih panjang memakai bucket hari. Laporan menampilkan zona waktu serta waktu pembaruan dan tidak melakukan polling otomatis.

Tanggal aktivasi disimpan saat kunjungan pertama diterima. Sebelum itu panel menampilkan data belum tersedia. Bucket sebelum aktivasi bernilai `null`, tidak digambar sebagai nol; bucket yang memuat waktu aktivasi ditandai sebagian. Nol hanya digunakan pada cakupan yang sudah tercatat.

Pembanding dimulai pada periode kalender sebelumnya dan memiliki durasi waktu berlalu yang sama dengan periode terpilih. Jika pencatatan belum mencakup awal pembanding, persentase tidak ditampilkan. Baseline nol dengan nilai kini positif tidak menghasilkan persentase tak terhingga. Waktu mulai dan akhir pembanding ditampilkan di panel.

## API dan database

- `POST /api/v1/analytics/pageviews`: body JSON `{ eventId, visitorId, sessionId, path }`. ID adalah UUID v4; batas body aktual 1 KiB; field tambahan ditolak. Origin harus cocok dengan `BETTER_AUTH_URL`. Deduplikasi memakai primary key `eventId`.
- Batas bersama PostgreSQL: 120 event diterima per ID browser per menit dan 2.000 event total per menit. Advisory transaction lock membuat pemeriksaan dan insert atomik antar-instance. Respons `429` menyertakan `Retry-After`. ID anonim bukan bukti identitas; limiter ini merupakan mitigasi dasar.
- `GET /api/v1/admin/traffic?period=7d`: menggunakan `resolveSession(request, ['ADMIN'])`. Mendukung `today`, `7d`, `30d`, atau `custom&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`. Respons privat `no-store`, berisi agregat saja.
- `WebsitePageView`: event anonim dan timestamp, dengan indeks waktu serta ID browser/waktu.
- `WebsiteTrafficState`: satu waktu aktivasi, tetap tersedia walaupun kelak ada kebijakan penghapusan event.
- Migrasi `20261109120000_website_traffic` hanya menambah tabel dan indeks; tidak mengubah transaksi peminjaman/penyewaan.

## Menjalankan pada lingkungan lain

Di direktori `backend`:

```sh
npm run db:generate
npm run db:deploy
```

Pastikan `DATABASE_URL` dan `BETTER_AUTH_URL` mengarah ke lingkungan yang benar, lalu build/deploy backend dan frontend. Tidak diperlukan provider analytics, API key tambahan, atau dependency baru. Data historis sebelum pemasangan tidak tersedia. Tidak ada backfill atau seed trafik.

## Verifikasi

```sh
# Dari backend
node --test test/traffic.test.js
npm run test:traffic-isolated

# Dari frontend
node --test test/traffic-tracker.test.mjs
npx tsc --noEmit
npm run build
```

Pengujian integrasi membuat schema acak `traffic_verify_*`, menerapkan seluruh migrasi, menjalankan service serta route handler nyata, lalu menghapus schema tersebut. Data uji tidak masuk laporan aplikasi.

Untuk pemeriksaan browser tambahan, jalankan frontend lokal pada `http://localhost:3000`, set `TRAFFIC_PLAYWRIGHT_MODULE` ke file `index.mjs` instalasi Playwright yang tersedia, kemudian jalankan test isolasi. Jika browser tersedia di lokasi lain, gunakan `TRAFFIC_BROWSER_EXECUTABLE` untuk path executable Chromium. Request API browser diteruskan ke handler nyata dengan database isolasi. Pemeriksaan mencakup kunjungan, refresh, navigasi SPA, pengecualian admin, seluruh filter, mobile, serta error/retry. Screenshot dihasilkan di `artifacts/traffic-verification/` dan menampilkan **data uji**, bukan trafik aktual.

Verifikasi 9 November 2026: 15 pengujian unit backend dan 9 frontend lulus; lint file yang diubah, TypeScript frontend, serta build kedua aplikasi lulus. Pengujian browser memakai viewport 1440×1000 dan 390×844. Endpoint melalui proxy frontend lokal mengembalikan 401 untuk laporan tanpa sesi, 204 untuk event uji yang dikecualikan, dan 400 untuk payload tidak valid. Migrasi trafik sudah diterapkan pada database development lokal.

Implementasi utama: `frontend/src/components/admin/traffic-panel.js`, `frontend/src/components/website-traffic-tracker.js`, `frontend/src/lib/traffic-tracker.mjs`, `backend/src/server/services/traffic.service.js`, dan `backend/src/server/analytics/traffic.js`.

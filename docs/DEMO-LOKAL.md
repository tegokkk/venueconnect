# Panduan Demo Lokal VenueConnect

## Status

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:3001/api/health`
- PostgreSQL lokal: port `5432`
- Migrasi: 10 migrasi, skema database mutakhir.
- Data demo: 15 gedung/ruang; database development lokal.
- Frontend saat ini dikonfigurasi sebagai pemohon mahasiswa melalui `frontend/.env`.

## Akun development

Gunakan kredensial demo secara manual pada layanan lokal. Panel isi otomatis sudah dipisahkan dari halaman masuk. Skrip fixture akun membatasi seed ke database lokal nonproduksi. Kalender demo tersedia melalui `/jadwal/demo` saat development.

Masuk melalui halaman `/masuk` pada server lokal menggunakan akun fixture development.

| Aktor UML Proposal | Nama Akun | Email | Kata Sandi | Hak Akses Utama |
| --- | --- | --- | --- | --- |
| **1. Sivitas Akademika (Mahasiswa)** | `Sivitas Akademika (Mahasiswa)` | `mahasiswa@students.polinela.ac.id` | `Mahasiswa2026!` | Cek gedung & jadwal, AI Chatbot, Login, Ajukan peminjaman (wajib PDF), Pantau status |
| **1. Sivitas Akademika (Dosen & Teknisi)** | `Sivitas Akademika (Dosen dan Teknisi)` | `sivitas@polinela.ac.id` | `SivitasPolinela2026!` | Cek gedung & jadwal, AI Chatbot, Login, Ajukan peminjaman internal, Pantau status |
| **2. Masyarakat Umum** | `Masyarakat Umum` | `umum@gmail.com` | `UmumPolinela2026!` | Cek gedung, jadwal & tarif BLU, AI Chatbot, Login, Ajukan penyewaan, Pantau status |
| **3. Pengelola (Rumah Tangga)** | `Pengelola (Rumah Tangga)` | `admin@polinela.ac.id` | `AdminPolinela2026!` | Login, Pantau status pengajuan, Kelola data gedung & tarif, Verifikasi pengajuan, Lihat jadwal & riwayat |
| **4. BLU (Badan Layanan Umum)** | `BLU (Badan Layanan Umum)` | `blu@polinela.ac.id` | `BluPolinela2026!` | Login, Kelola data gedung & tarif layanan BLU, Verifikasi pembayaran sewa BLU |
| **5. Penjaga Gedung** | `Penjaga Gedung` | `penjaga@polinela.ac.id` | `PenjagaPolinela2026!` | Login, Lihat jadwal & riwayat penggunaan gedung, Koordinasi serah-terima kunci |

Untuk berpindah peran UI, keluar dari sesi aktif dan masuk dengan akun demo yang sesuai.

## Skenario siap ditampilkan

Database development lokal memiliki dua pengajuan sintetis:

| Referensi | Acara | Jadwal | Status |
| --- | --- | --- | --- |
| `BK-MVYXWTCT-587EA7EA` | `DEMO SEMINAR HASIL - VenueConnect` | 1 Desember 2026, 10.00–12.00 WIB | `CONFIRMED` |
| `BK-MVYXZ2NQ-07863387` | `DEMO SEMINAR HASIL - antrean review` | 2 Desember 2026, 10.00–12.00 WIB | `SUBMITTED` |

Keduanya memakai Gedung CB dan masing-masing memiliki satu lampiran PDF sintetis bertanda demo, bukan dokumen resmi. Berkas contoh tersedia di `tmp/demo-student-document.pdf`.

Urutan demo yang disarankan:

1. Masuk sebagai mahasiswa, buka `/akun/pengajuan` dan tampilkan kedua pengajuan.
2. Keluar dan masuk sebagai admin, lalu buka `/admin`. Pengajuan berstatus `SUBMITTED` sudah muncul di antrean dan dapat dilanjutkan untuk review langsung.
3. Jika ingin memeragakan hasil akhir, gunakan pengajuan pertama yang sudah `CONFIRMED` sebagai contoh selesai.
4. Jelaskan bahwa contoh ini menggunakan akun fixture lokal dan tidak membuktikan kesiapan lingkungan produksi atau UAT.

Jangan gunakan data pribadi atau mengunggah dokumen resmi untuk sesi demo lokal ini.

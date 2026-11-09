# Panduan Demo Lokal VenueConnect

## Status

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:3001/api/health`
- PostgreSQL lokal: port `5432`
- Migrasi: 10 migrasi, skema database mutakhir.
- Data demo: 15 gedung/ruang; database development lokal.
- Frontend saat ini dikonfigurasi sebagai pemohon mahasiswa melalui `frontend/.env`.

## Akun development

Autentikasi belum menjadi login produksi. Frontend mengirim `x-user-id` berdasarkan `NEXT_PUBLIC_DEV_USER_ID`; gunakan hanya dengan backend lokal development.

| Aktor UML Proposal | Nama Akun | Email | Kata Sandi | Hak Akses Utama |
| --- | --- | --- | --- | --- |
| **1. Sivitas Akademika (Mahasiswa)** | `Sivitas Akademika (Mahasiswa)` | `mahasiswa@students.polinela.ac.id` | `Mahasiswa2026!` | Cek gedung & jadwal, AI Chatbot, Login, Ajukan peminjaman (wajib PDF), Pantau status |
| **1. Sivitas Akademika (Dosen & Teknisi)** | `Sivitas Akademika (Dosen dan Teknisi)` | `sivitas@polinela.ac.id` | `SivitasPolinela2026!` | Cek gedung & jadwal, AI Chatbot, Login, Ajukan peminjaman internal, Pantau status |
| **2. Masyarakat Umum** | `Masyarakat Umum` | `umum@gmail.com` | `UmumPolinela2026!` | Cek gedung, jadwal & tarif BLU, AI Chatbot, Login, Ajukan penyewaan, Pantau status |
| **3. Pengelola (Rumah Tangga)** | `Pengelola (Rumah Tangga)` | `admin@polinela.ac.id` | `AdminPolinela2026!` | Login, Pantau status pengajuan, Kelola data gedung & tarif, Verifikasi pengajuan, Lihat jadwal & riwayat |
| **4. BLU (Badan Layanan Umum)** | `BLU (Badan Layanan Umum)` | `blu@polinela.ac.id` | `BluPolinela2026!` | Login, Kelola data gedung & tarif layanan BLU, Verifikasi pembayaran sewa BLU |
| **5. Penjaga Gedung** | `Penjaga Gedung` | `penjaga@polinela.ac.id` | `PenjagaPolinela2026!` | Login, Lihat jadwal & riwayat penggunaan gedung, Koordinasi serah-terima kunci |

Untuk berpindah peran UI, ubah `NEXT_PUBLIC_DEV_USER_ID` di `frontend/.env`, lalu restart `npm run dev` pada folder `frontend`. Backend tetap berjalan pada port 3001. Kembalikan UUID mahasiswa setelah demo pemohon.

## Skenario siap ditampilkan

Database development lokal memiliki dua pengajuan sintetis:

| Referensi | Acara | Jadwal | Status |
| --- | --- | --- | --- |
| `BK-MVYXWTCT-587EA7EA` | `DEMO SEMINAR HASIL - VenueConnect` | 1 Desember 2026, 10.00–12.00 WIB | `CONFIRMED` |
| `BK-MVYXZ2NQ-07863387` | `DEMO SEMINAR HASIL - antrean review` | 2 Desember 2026, 10.00–12.00 WIB | `SUBMITTED` |

Keduanya memakai Gedung CB dan masing-masing memiliki satu lampiran PDF sintetis bertanda demo, bukan dokumen resmi. Berkas contoh tersedia di `tmp/demo-student-document.pdf`.

Urutan demo yang disarankan:

1. Dengan UUID mahasiswa yang sudah disetel, buka `/akun/pengajuan` dan tampilkan kedua pengajuan.
2. Ubah UUID ke admin, restart frontend, lalu buka `/admin`. Pengajuan berstatus `SUBMITTED` sudah muncul di antrean dan dapat dilanjutkan untuk review langsung.
3. Jika ingin memeragakan hasil akhir, gunakan pengajuan pertama yang sudah `CONFIRMED` sebagai contoh selesai.
4. Jelaskan bahwa contoh ini menggunakan identitas development dan tidak membuktikan kesiapan autentikasi produksi atau UAT.

Jangan gunakan data pribadi atau mengunggah dokumen resmi untuk sesi demo lokal ini.

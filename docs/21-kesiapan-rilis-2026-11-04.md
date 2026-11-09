# Kesiapan rilis VenueConnect — 4 November 2026

## Keputusan yang sudah diberikan

- ADMIN pengelola adalah **Subbagian Rumah Tangga**. Sesi produksi menolak akun ADMIN tanpa `operatorUnit=SUBBAGIAN_RUMAH_TANGGA`.
- Login produksi memakai email dan kata sandi. Pendaftaran publik selalu membuat akun awal pemohon umum (`EXTERNAL`/`UMUM`); pengguna tidak dapat memilih role petugas. Email harus diverifikasi sebelum masuk. ADMIN dapat mengotorisasi akun institusi setelah memeriksa status resmi.
- Bukti pembayaran yang diunggah sebelum tenggat menahan slot sampai verifier memutuskan. Antrean menandai pemeriksaan yang melewati tenggat. Referensi/bukti baru sesudah tenggat ditolak dalam alur normal.

## Pekerjaan teknis yang disiapkan

1. Better Auth menggunakan tabel User yang ada, sesi cookie, verifikasi email, reset kata sandi, dan rate limit berbagi database. `npm run admin:provision -- <email>` mempromosikan akun institusi yang sudah diverifikasi menjadi ADMIN Subbagian Rumah Tangga dan mencabut sesi lama. Jalankan hanya oleh pengelola database yang berwenang setelah identitas petugas diperiksa.
2. Penyimpanan berkas privat S3-compatible tersedia untuk produksi. Bucket harus privat, kredensial hanya diberi `GetObject`, `PutObject`, dan `DeleteObject` pada prefiks `private-documents/`; endpoint berkas tetap memeriksa kepemilikan/role. Siapkan backup dan retensi bucket sesuai kebijakan institusi.
3. Pengajuan menyimpan pilihan fasilitas sebagai snapshot terstruktur. Quote sewa diambil untuk tanggal dan durasi yang dipilih; API menolak harga/versi tarif yang berubah saat submit. Kunci permintaan mencegah duplikasi ketika respons hilang.
4. ADMIN mengotorisasi akun mahasiswa, dosen/pegawai, dan verifier dari `/admin/penugasan` dengan referensi pemeriksaan identitas resmi. Approver dan petugas gedung wajib memiliki assignment per gedung. Akun operator harus aktif, email institusinya terverifikasi, dan telah diotorisasi sebagai pegawai. Perubahan role mencabut sesi lama; akun dapat dinonaktifkan dengan jejak audit.
5. Endpoint `POST /api/internal/jobs/expire-bookings` memakai `JOB_SECRET`. Job mencatat jumlah kedaluwarsa, bukti tepat waktu yang masih menunggu verifier, dan kegagalan. Monitoring harus memberi alert jika `failed > 0` atau antrean `heldForVerification > 0` melewati waktu pemeriksaan yang disepakati.

## Menyiapkan staging

Persyaratan luar repository: domain staging dengan DNS dan TLS, server Docker Compose, bucket S3 privat khusus staging dengan HTTPS, akun SMTP, kredensial database, serta personel pengelola. Tidak ada kredensial atau layanan tersebut yang disediakan otomatis oleh repository.

1. Salin `deploy/staging.env.example` menjadi `deploy/.env.staging` di server staging; isi semua nilai dengan secret unik. URL database harus mengandung kata sandi yang di-URL-encode. Jangan masukkan file itu ke Git.
2. Buat bucket privat, batasi kredensial ke prefiks `private-documents/`, aktifkan enkripsi, versioning/backup, dan pengujian restore sesuai keputusan TI.
3. Dari folder `deploy`, jalankan `docker compose --env-file .env.staging -f staging.compose.yml build`.
4. Jalankan database saja, lalu migrasi: `docker compose --env-file .env.staging -f staging.compose.yml up -d db` dan `docker compose --env-file .env.staging -f staging.compose.yml run --rm backend npm run db:deploy`.
5. Jalankan layanan: `docker compose --env-file .env.staging -f staging.compose.yml up -d`. Periksa `/api/health` melalui domain HTTPS, `/api/auth/ok`, login, dan job expiry. Periksa log `expiry_scheduler` serta siapkan monitor eksternal untuk status dan alert.
6. Daftarkan email petugas Subbagian Rumah Tangga, verifikasi melalui SMTP staging, jalankan `npm run admin:provision -- petugas@polinela.ac.id` di container backend, lalu masuk ulang. Otorisasi akun institusi dengan referensi pemeriksaan resmi, kemudian berikan penugasan approver/petugas gedung dari halaman ADMIN.

Compose ini adalah rancangan staging; Docker tidak tersedia di mesin pengembangan saat dokumen ini dibuat, sehingga deployment Compose belum dijalankan.

## Gerbang sebelum akses publik

- Validasi identitas ruang/gedung, kapasitas, fasilitas, foto, izin publikasi, tarif serta syarat resmi bersama Subbagian Rumah Tangga dan BLU.
- Tetapkan rekening, jadwal dan petugas verifikasi pembayaran, penanganan penolakan setelah tenggat, pembatalan/refund, pengembalian dana, serta target waktu pemeriksaan bukti.
- Tetapkan sumber resmi dan petugas pemeriksa status mahasiswa/dosen/pegawai serta penunjukan verifier pembayaran. Form otorisasi mencatat referensi pemeriksaan; kecocokan dengan sumber institusi tetap harus diperiksa oleh ADMIN.
- Uji UAT di staging dengan akun berbeda: pemohon luar, mahasiswa, ADMIN Rumah Tangga, approver gedung A/B, petugas gedung A/B, dan verifier. Uji izin negatif antar akun/gedung, tarif berubah sebelum submit, retry request setelah respons hilang, bukti sebelum/sesudah tenggat, job expiry, dan restore database+berkas.
- Tetapkan owner support, alert, jadwal backup, RPO/RTO, retensi dan proses insiden. Ambil bukti tertulis keberhasilan UAT dan persetujuan pemilik proses sebelum membuka pengajuan nyata.

Status pada 4 November: migrasi dan routing schema diuji pada PostgreSQL terisolasi. Uji terisolasi lulus melalui proxy frontend untuk pendaftaran, verifikasi email via SMTP tiruan, login, larangan akses ADMIN, bootstrap ADMIN Rumah Tangga, otorisasi akun institusi, pencabutan sesi, penugasan gedung, serta penonaktifan dan pengaktifan akun. Uji pengajuan lulus untuk snapshot fasilitas, quote, idempotensi, serta tarif berubah. Uji pembayaran lulus untuk penahanan slot sampai keputusan verifier. Build, lint, dan tes unit backend/frontend lulus; URL kalender demo memberi 404 pada build produksi. Uji SMTP nyata, S3 nyata, Docker Compose, alur produksi penuh, dan UAT institusi belum dilakukan.

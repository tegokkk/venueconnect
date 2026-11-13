# Eksekusi prioritas wajib — 12 November 2026

## Status pekerjaan

Perubahan teknis sudah diterapkan pada working tree dan migrasi sudah dijalankan pada database development lokal. Rekening, kontak, jam layanan, kebijakan pembatalan/refund, dan ketetapan masa simpan **ditunda sesuai arahan pengguna**. Nilai resmi tidak dikarang; penerimaan identitas dan pengajuan sewa produksi ditahan sampai konfigurasi yang diperlukan tersedia.

Ini bukan pernyataan bahwa layanan sudah diterapkan atau disahkan untuk publik. Docker/Nginx, SMTP dan S3 institusi belum dijalankan/dihubungkan pada sesi ini. Tidak ada transaksi bisnis atau pemberian hak petugas nyata yang dilakukan untuk pengujian.

| Temuan wajib | Implementasi | Status |
|---|---|---|
| Lampiran pendaftaran semu | Pendaftaran disederhanakan menjadi nama, email dan kata sandi. Tidak meminta NIK/KTP atau mengklaim berkas telah terkirim. KTM/kartu institusi dikirim setelah email terverifikasi dan login melalui Profil & Identitas, ke penyimpanan privat server. | Selesai di kode dan diuji. |
| Kategori akun tidak terhubung | Permohonan kategori tersimpan di database; ADMIN memiliki antrean, unduhan privat, keputusan dan catatan perbaikan. Persetujuan memberi kategori internal dan MEMBER, mencabut sesi lama, serta mencatat audit. Verifikasi tidak memberikan role petugas. | Selesai di kode dan diuji. |
| Storage produksi bertentangan | Compose produksi memakai S3; startup memeriksa konfigurasi wajib dan tidak menerima provider lokal. | Selesai di konfigurasi; perlu uji bucket nyata. |
| Routing Nginx/Compose | Backend dan frontend hanya dipetakan ke loopback host. Nginx meneruskan API ke backend yang kini dapat dijangkau. Jalur job internal tidak dibuka melalui Nginx/Caddy. Health staging diarahkan ke backend. | Selesai di konfigurasi; perlu uji pada server. |
| Scheduler expiry | Worker berjalan tiap 60 detik; hasil/waktu sukses dan gagal tersimpan di JobState. Health memeriksa umur sukses dan antrean bukti melewati ambang pemeriksaan. Compose mempunyai healthcheck scheduler. | Selesai di kode dan pengujian terisolasi; belum dijalankan pada server produksi. |
| Pembayaran belum jelas | Konfigurasi tujuan pembayaran dan kebijakan layanan, endpoint informasi publik, tampilan pada detail pembayaran, dan penahanan pengajuan/persetujuan sewa ketika konfigurasi produksi belum siap. Istilah VA/verifikasi otomatis pada prosedur diselaraskan dengan transfer manual. | Mekanisme selesai; nilai resmi ditunda. |
| Kontak dan pengelolaan data | Halaman informasi penggunaan data, tautan di pendaftaran/footer, konfigurasi kontak/jam layanan/masa simpan, dan penahanan upload identitas produksi sampai informasi yang diperlukan lengkap. Metadata identitas lama di browser dibersihkan untuk akun yang membuka profil/berhasil mendaftar. | Mekanisme selesai; keputusan resmi dan pelaksanaan retensi ditunda. |
| Backup tidak sesuai deployment | Dump melalui container PostgreSQL; snapshot S3 mencakup proposal, bukti bayar dan identitas, memeriksa referensi database serta SHA-256. Arsip dienkripsi AES-256-GCM. Restore berkas hanya ke bucket recovery berbeda dan kosong. | Implementasi dan pengujian lokal selesai; uji Docker/S3 serta salinan off-site masih diperlukan. |

## Alur identitas yang baru

1. Pemohon membuat akun dan memverifikasi email. Akun awal tetap kategori umum.
2. Pemohon dengan email institusi membuka **Profil & Identitas**, memilih kategori mahasiswa atau dosen/pegawai, lalu mengunggah satu PDF/JPG/PNG maksimal 5 MB. Nomor identitas tidak dikumpulkan sebagai field terpisah.
3. Backend membatasi ukuran request aktual, memeriksa tipe serta isi berkas, menyimpannya dengan nama/kunci acak, dan menolak kiriman lain selama permohonan masih menunggu keputusan.
4. ADMIN membuka **Akun Institusi & Penugasan Gedung → Antrean Verifikasi Identitas Sivitas**. Hanya pemilik dan ADMIN dapat mengunduh berkas. Operator lain tidak otomatis mendapat akses identitas.
5. Pengelola memberi catatan pemeriksaan, lalu menyetujui kategori atau meminta perbaikan. Versi permohonan dan penguncian baris mencegah keputusan berdasarkan berkas lama atau keputusan ganda.
6. Jika disetujui, pengguna perlu masuk kembali. Jika ditolak, profil menampilkan alasan dan menerima berkas perbaikan. Berkas lama yang diganti dibersihkan. Notifikasi dan jejak audit dicatat.

Otorisasi institusi manual yang sudah ada tetap tersedia dan menyelaraskan status permohonan identitas yang masih menunggu. Pemeriksaan identitas tidak menggantikan pemeriksaan sumber institusi oleh petugas.

## Hasil verifikasi

| Pemeriksaan | Hasil |
|---|---|
| Unit backend | 21 lulus, termasuk validasi identitas, pembatasan multipart, konfigurasi produksi, snapshot berkas dan integritas enkripsi. |
| Unit frontend | 9 lulus. |
| Integrasi identitas terisolasi | Lulus: kiriman bersamaan, akses negatif antar akun/role, unduhan privat, revisi, versi lama, persetujuan bersamaan, kategori, pencabutan sesi, audit, notifikasi dan otorisasi manual. |
| Integrasi scheduler terisolasi | Lulus: secret wajib, belum pernah berjalan → unhealthy, sukses tercatat → healthy, sukses terlalu lama → unhealthy. |
| Integrasi booking terisolasi | Lulus: quote, snapshot fasilitas, idempotensi retry, key konflik, tarif berubah, pencarian dan retry draft. |
| Integrasi payment terisolasi | Lulus: bukti tepat waktu tetap menahan slot, tanpa bukti kedaluwarsa, verifikasi setelah tenggat dan penolakan setelah tenggat. |
| Smoke test server produksi lokal | Lulus: runtime service-info mengikuti environment, layanan yang belum siap tertutup, header development tidak melewati autentikasi, antrean admin dan endpoint job memerlukan autentikasi. Tidak memanggil SMTP/S3 nyata atau menjalankan expiry pada data bisnis. |
| Lint | Frontend dan backend lulus. Output build terpisah dikecualikan dari lint serta Docker context. |
| Build | Frontend dan backend lulus; memakai `.next-release-check` agar server development aktif tidak terganggu. Build backend masih mencatat error saat probe prerender pada handler lama yang menangkap kontrol alur Next.js; pengujian runtime di atas lulus. |
| TypeScript frontend | Lulus. |
| Restore lokal | Database dan 4 berkas privat berhasil dipulihkan ke cluster/direktori sementara; 4 referensi berkas cocok, tidak ada berkas tak bereferensi; sekitar 29,9 detik. Sumber tidak ditimpa dan lingkungan latihan dibersihkan. |
| Konfigurasi | YAML Compose/CI berhasil diparse dan sintaks Bash backup lulus pemeriksaan. Ini tidak menggantikan `docker compose config` dan `nginx -t` pada server. |
| Browser | Pendaftaran baru teramati tanpa input berkas identitas; pada 375 × 812 tidak teramati overflow horizontal. Profil akun sivitas lama menampilkan status sudah diotorisasi. |

CI ditambah PostgreSQL sementara dan pengujian integrasi identitas, booking serta payment. Tes tidak membuat data dummy pada database bisnis; pengujian integrasi memakai schema sementara yang dibersihkan.

## Menyiapkan server produksi

Topologi yang dipilih: Nginx pada host → port loopback frontend/backend; PostgreSQL dan scheduler hanya dalam jaringan Compose. Konfigurasi Nginx berada di `deploy/nginx/venueconnect.polinela.ac.id.conf`. DNS, TLS dan konfigurasi host perlu disiapkan pengelola server.

1. Salin `deploy/production.env.example` menjadi `deploy/.env.production` pada server dan isi secret unik, koneksi database, SMTP serta bucket S3 privat. Password pada `PRODUCTION_DATABASE_URL` harus di-URL-encode dan cocok dengan `POSTGRES_PASSWORD`; hostname database adalah `postgres`.
2. Pertahankan `PUBLIC_RENTAL_OPEN=false` selama nilai resmi ditunda. Jangan menggunakan akun development/demo atau menjalankan seed development pada produksi.
3. Dari root repository, jalankan:

```bash
docker compose --env-file deploy/.env.production -f docker-compose.prod.yml config --quiet
docker compose --env-file deploy/.env.production -f docker-compose.prod.yml build
docker compose --env-file deploy/.env.production -f docker-compose.prod.yml up -d postgres
docker compose --env-file deploy/.env.production -f docker-compose.prod.yml run --rm --no-deps backend npm run db:deploy
docker compose --env-file deploy/.env.production -f docker-compose.prod.yml up -d backend frontend expiry_scheduler
```

4. Pasang konfigurasi Nginx dan verifikasi dengan `nginx -t` sebelum menerapkannya. Periksa HTTPS `/api/health`, katalog, login, reset email, upload/download privat dan hak akses negatif. `/api/internal/` dari domain publik harus ditolak.
5. Daftarkan serta verifikasi akun resmi pengelola sebelum menjalankan prosedur `admin:provision` yang sudah tersedia. Penunjukan petugas tetap keputusan institusi.
6. Hubungkan pemantau host/container ke status `unhealthy` backend/scheduler dan log `expiry.failed` / `expiry.attention_required`. Tujuan alert belum dikonfigurasi pada sesi ini. `PAYMENT_REVIEW_SLA_HOURS` adalah ambang teknis yang perlu diselaraskan dengan target kerja yang disepakati.

Sesudah data resmi disahkan, isi `SERVICE_CONTACT_EMAIL`, `SERVICE_HOURS`, `PAYMENT_BANK_NAME`, `PAYMENT_ACCOUNT_NAME`, `PAYMENT_ACCOUNT_NUMBER`, `SERVICE_CANCELLATION_POLICY`, `SERVICE_REFUND_POLICY`, `SERVICE_DATA_RETENTION_POLICY`, serta `SERVICE_POLICY_REFERENCE`. Nomor telepon opsional. Buka sewa dengan `PUBLIC_RENTAL_OPEN=true` hanya setelah UAT dan konfigurasi di atas lengkap. Perubahan environment memerlukan pembuatan ulang container terkait.

## Backup dan pemulihan

`deploy/scripts/backup-db.sh --offline` adalah backup **dengan penghentian layanan sementara** agar database dan berkas konsisten. Jalankan dalam jendela pemeliharaan. Script menghentikan backend/frontend/scheduler yang sebelumnya aktif, lalu memulihkannya ketika selesai atau gagal. PostgreSQL tetap berjalan. Jangan memberi akses tulis bucket atau database kepada penulis lain selama backup.

Prasyarat host: Bash, Docker Compose, `tar`, `sha256sum`, ruang cukup, dan direktori backup absolut di luar checkout. Masukkan `BACKUP_ENCRYPTION_KEY` berupa 64 karakter hex acak melalui penyimpanan secret pengelola. Simpan kunci terpisah dari arsip; jangan memasukkannya ke Git atau log. Untuk kredensial backup terpisah, sediakan `BACKUP_AWS_ACCESS_KEY_ID`, `BACKUP_AWS_SECRET_ACCESS_KEY`, serta session token jika diperlukan. Role backup memerlukan `ListBucket` pada prefiks privat dan `GetObject`; role aplikasi tidak harus diberi hak listing.

Set `BACKUP_DIR` dan secret melalui environment aman, kemudian:

```bash
bash deploy/scripts/backup-db.sh --offline
```

Keluaran sukses adalah `.tar.gz.vcbk` beserta `.sha256`. File yang direferensikan database tetapi hilang dari bucket menyebabkan backup gagal. Backup yang gagal tidak dinyatakan sukses; direktori `.incomplete-*` mungkin tertinggal untuk pemeriksaan dengan akses terbatas. Jadwal, retensi dan lokasi off-site belum ditetapkan; script tidak menghapus backup lama. Salin arsip terenkripsi dan checksum ke penyimpanan terpisah setelah sukses.

Untuk latihan pemulihan, gunakan direktori baru, database PostgreSQL 15+ terpisah dan bucket recovery kosong. Di image backend, utilitas berikut tersedia:

```text
node scripts/backup-envelope.mjs decrypt ARSIP.vcbk ARSIP.tar.gz
node scripts/private-storage-backup.mjs verify DIREKTORI/private
node --experimental-strip-types scripts/private-storage-backup.mjs restore DIREKTORI/private
```

Dekripsi membaca kunci dari `BACKUP_ENCRYPTION_KEY`, menolak penimpaan file tujuan, dan hanya menerbitkan plaintext setelah autentikasi arsip berhasil. Ekstrak arsip ke direktori recovery, verifikasi `database.sha256`, lalu gunakan `pg_restore` terhadap **database recovery yang baru**, bukan database produksi. Restore S3 memerlukan `RESTORE_S3_BUCKET` yang berbeda dari bucket aplikasi dan benar-benar kosong; seluruh checksum berkas diperiksa setelah upload. Kredensial recovery harus mempunyai akses ke bucket tujuan tersebut.

Bandingkan jumlah data dan referensi proposal/bukti/identitas dengan manifest serta buka berkas menggunakan akun uji pada aplikasi recovery. Catat waktu dan hasil. Restore Docker/S3 nyata belum dilakukan pada sesi ini. Latihan lokal Windows yang sudah dijalankan tersedia melalui `scripts/restore-drill.ps1` dan kini mencakup identitas serta status job.

## Batas penyelesaian

Penambahan skema bersifat aditif. Tidak menghapus booking, dokumen atau akun nyata. Belum melakukan deployment, migrasi server eksternal, penyetelan DNS/TLS, pengiriman email nyata, upload ke bucket institusi, pemasangan cron/off-site backup, penetapan kebijakan resmi atau pengaktifan pengajuan publik. UAT institusi dan pembuktian infrastruktur nyata tetap menjadi gerbang sebelum rilis publik.

Bukti tampilan pendaftaran: [desktop](assets/release-2026-11-12/pendaftaran.jpg), [ponsel](assets/release-2026-11-12/pendaftaran-mobile.jpg).

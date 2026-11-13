# Analisis kesiapan penggunaan umum VenueConnect Polinela

Tanggal: 12 November 2026. Dasar: working tree saat audit, termasuk perubahan lokal yang belum di-commit.

Pembaruan: pekerjaan teknis setelah audit dan bagian yang ditunda tercatat di [laporan eksekusi prioritas wajib](26-eksekusi-prioritas-wajib-2026-11-12.md). Temuan di bawah merupakan kondisi saat audit, sebelum perubahan tersebut.

## Keputusan

**Belum siap dibuka untuk pengajuan masyarakat umum.** Fondasi fitur cukup lengkap untuk melanjutkan pengujian internal, tetapi ada ketidaksesuaian pendaftaran dan konfigurasi produksi yang menghambat penggunaan nyata. Prioritas berikutnya adalah menyelesaikan alur identitas, deployment, pembayaran, dan operasional; penambahan fitur visual memberi manfaat lebih kecil pada tahap ini.

Penilaian ini tidak memberi persentase kesiapan karena belum ada hasil UAT institusi dan pengukuran produksi yang cukup untuk mendukung angka tersebut.

## Cakupan dan hasil pemeriksaan

- Meninjau autentikasi, kategori akun, pengajuan, ketersediaan, pembayaran, penyimpanan dokumen, notifikasi, skema, CI, deployment, serta dokumentasi operasional.
- Memeriksa dashboard pemohon dan halaman pendaftaran melalui browser lokal. Pemeriksaan pendaftaran pada viewport 375 × 812 menunjukkan navigasi mobile aktif dan tidak menunjukkan overflow horizontal pada halaman itu. Ini bukan pengujian semua halaman/perangkat.
- Backend: `node --test test/*.test.js` — **15 lulus**.
- Frontend: `node --test test/*.test.mjs` — **9 lulus**.
- `npm run lint` backend dan frontend — **lulus, tanpa keluaran error/warning**.
- Frontend: `npx tsc --noEmit` — **lulus**.
- `npm audit --omit=dev --json` backend dan frontend — **0 kerentanan yang dilaporkan registry**. Ini bukan bukti seluruh aplikasi bebas masalah keamanan dan tidak mencakup audit dependency development.
- Reproduksi factory storage dengan `NODE_ENV=production` dan `STORAGE_PROVIDER=local` menghasilkan **`Unsupported storage provider: local`**.

Tidak menjalankan ulang build karena server development sedang aktif di port 3000/3001. Tidak melakukan submit, approve, pembayaran, perubahan akun, atau perubahan data bisnis. Docker/Nginx, SMTP nyata, S3 nyata, uji beban, restore produksi, dan alur end-to-end produksi belum diverifikasi pada sesi ini. Hasil audit lama tidak diperlakukan sebagai bukti pengujian terbaru.

## Fondasi yang sudah tersedia

Katalog gedung, kalender WIB, pemisahan peminjaman internal dan penyewaan, autentikasi dengan verifikasi email/reset kata sandi, otorisasi role dan penugasan gedung, draft mahasiswa dan proposal PDF, review/revisi/persetujuan, pembayaran transfer manual dan verifikasi bukti, serah-terima/pengembalian, audit trail, serta notifikasi dalam aplikasi sudah memiliki implementasi.

Backend menggunakan transaksi dan penguncian jadwal untuk mengendalikan benturan reservasi. Pengajuan mendukung request key untuk retry, snapshot fasilitas, dan konfirmasi versi tarif. Dokumen memiliki penyimpanan privat dan pemeriksaan akses. Mekanisme ini layak dipertahankan, dengan pengujian integrasi ulang sebelum rilis.

## Temuan yang menghambat pembukaan publik — P1

### 1. Pendaftaran menyatakan identitas terkirim padahal belum ada upload

**Bukti:** `frontend/src/components/auth-form.js:167` mengirim hanya nama, email, kata sandi, dan callback ke `signUp.email`. Pada baris 177–190, kode menyimpan kategori, nomor identitas, nama file, dan ukuran ke `localStorage`; konten file tidak dikirim. Baris 201 menyatakan pendaftaran berhasil dikirim beserta lampiran. Pencarian `vc_identity_` hanya menemukan penulisan pada komponen ini, tanpa alur pembacaan/verifikasi petugas.

**Dampak:** pemohon percaya KTM/KTP sudah diterima, sedangkan petugas tidak mempunyai berkas untuk memeriksa identitas. NIK/NPM juga tersimpan pada browser tanpa alur pengelolaan yang jelas.

**Perbaikan:** putuskan kebutuhan identitas yang benar-benar diperlukan. Jika dokumen wajib, buat penyimpanan privat server, status pemeriksaan, antrean petugas, alasan penolakan, dan perbaikan berkas. Jika belum diperlukan, hapus kewajiban memilih file dan pernyataan bahwa berkas telah terkirim.

**Selesai bila:** berkas yang diklaim diterima dapat diakses petugas yang berhak dari perangkat lain; kegagalan upload tidak ditampilkan sebagai sukses; nomor identitas tidak disimpan di browser tanpa kebutuhan dan batas masa simpan yang jelas.

### 2. Pilihan kategori pendaftar belum menjadi permohonan otorisasi akun

**Bukti:** form menawarkan mahasiswa, dosen/teknisi, dan umum. Backend `backend/src/server/auth/auth.js:29` menetapkan pendaftaran publik sebagai `EXTERNAL` / `UMUM` dengan `input: false`. Otorisasi akun institusi sudah ada di `/admin/penugasan`, tetapi pilihan kategori dari pendaftaran hanya disimpan di browser.

**Dampak:** mahasiswa dapat memilih kategori mahasiswa tetapi sesudah login tetap mendapat jalur umum sampai ADMIN mengotorisasi secara terpisah. Pengguna tidak mendapatkan status permohonan verifikasi atau penjelasan kapan akses internal diberikan.

**Perbaikan:** pertahankan keputusan kategori resmi di server, tambahkan permohonan verifikasi dan status yang dapat dilihat pengguna. Bedakan kategori yang diminta dengan kategori yang sudah disahkan. Jangan memberikan role internal langsung dari pilihan form.

**Selesai bila:** pendaftar baru memahami statusnya, petugas menerima permohonan yang sesuai, dan persetujuan/penolakan memperbarui akses dengan jejak audit.

### 3. Penyimpanan pada Compose produksi bertentangan dengan backend

**Bukti:** `docker-compose.prod.yml:35` memilih `STORAGE_PROVIDER: local`; `backend/src/server/storage/storage-provider.js:109` mengizinkan local hanya di luar mode produksi. Error tersebut berhasil direproduksi.

**Dampak:** operasi upload/baca proposal dan bukti bayar melalui provider tersebut gagal saat produksi. Homepage atau health check database tetap dapat terlihat sehat karena tidak memeriksa storage.

**Perbaikan:** gunakan konfigurasi S3 privat yang sudah didukung, dengan bucket, region, kredensial dan enkripsi yang benar. Pastikan prosedur backup mengikuti storage yang dipilih.

**Selesai bila:** pada container produksi, proposal dan bukti bayar berhasil diunggah/diunduh oleh pemilik atau petugas berhak, dan akses pihak lain ditolak.

### 4. Nginx dan Compose produksi belum membentuk jalur API yang konsisten

**Bukti:** `deploy/nginx/venueconnect.polinela.ac.id.conf:8` mengarah ke `127.0.0.1:3001`, dan blok `/api/` meneruskan ke upstream itu. Compose produksi tidak memetakan port backend ke host; hanya frontend memetakan `3000:3000`.

**Dampak:** jika kedua konfigurasi ini dipasang bersama dengan Nginx di host, API mengarah ke backend yang tidak dapat dicapai pada alamat tersebut, kecuali ada proses/konfigurasi lain di luar repository. Ini merupakan ketidaksesuaian konfigurasi, belum reproduksi deployment nyata.

**Perbaikan:** pilih satu topologi: Nginx dalam jaringan Compose, backend hanya dipetakan ke loopback host, atau routing API melalui proxy frontend dengan pengecualian health/job yang dirancang jelas. Hindari publikasi backend langsung ke semua interface.

**Selesai bila:** lewat domain HTTPS yang sama, katalog, auth, upload/download, health, serta endpoint job yang dipilih dapat diuji sesuai hak akses.

### 5. Scheduler expiry belum tercantum dalam Compose produksi

**Bukti:** Compose produksi memasukkan `JOB_SECRET` tetapi tidak mempunyai scheduler. Sebaliknya, `deploy/staging.compose.yml:57` sudah mempunyai `expiry_scheduler`. Backend menyediakan endpoint dan service expiry; keberadaan service bukan bukti job dijalankan terjadwal.

**Dampak:** tagihan lewat tenggat berpotensi menahan jadwal apabila tidak ada pemanggil eksternal. Penjadwal di luar repository mungkin tersedia, tetapi belum diverifikasi.

**Perbaikan:** pasang penjadwal produksi, catat waktu sukses terakhir, dan kirim alert jika job gagal atau antrean bukti bayar melewati target pemeriksaan. Bukti yang diunggah tepat waktu memang sengaja menahan slot sampai verifier memutuskan; target waktu petugas harus ditetapkan.

**Selesai bila:** tagihan terlambat tanpa bukti tepat waktu melepaskan slot otomatis, bukti tepat waktu tetap terlindungi, dan kegagalan job diketahui pengelola.

### 6. Pembayaran belum memberi instruksi resmi yang cukup untuk pengguna umum

**Bukti:** `frontend/src/app/(member)/dashboard/[id]/booking-detail-view.js:612` meminta transfer mengikuti instruksi resmi pengelola, tanpa menampilkan tujuan pembayaran terstruktur pada bagian itu. Model/service yang ditinjau berfokus pada referensi, bukti, dan verifikasi; tidak ditemukan modul rekening tujuan, invoice/kuitansi, atau refund. Halaman prosedur menyebut rekening/VA, sedangkan implementasi pembayaran yang ditemukan adalah transfer manual.

**Dampak:** penyewa perlu bertanya di luar sistem untuk mengetahui ke mana membayar dan bagaimana menindaklanjuti pembatalan setelah transfer.

**Perbaikan:** tetapkan dan tampilkan bank, nama penerima, rekening resmi, nominal, batas waktu, cara konfirmasi, serta kontak eskalasi. Tetapkan SOP bukti ditolak, keterlambatan verifikasi, pembatalan dan pengembalian dana; proses refund manual dapat digunakan asalkan jelas dan tercatat. Sediakan bukti transaksi yang dapat dicetak bila dibutuhkan operasional. Selaraskan penyebutan VA dengan kemampuan yang benar-benar tersedia.

**Selesai bila:** penyewa dapat menyelesaikan pembayaran dan memahami status serta langkah berikut tanpa menebak instruksi. Payment gateway otomatis bukan syarat mutlak untuk rilis.

### 7. Kontak layanan dan pengelolaan data belum siap dipakai publik

**Bukti:** `frontend/src/app/bantuan/page.js:172` masih menampilkan “Menunggu Ketetapan” untuk kontak/jam layanan. Tidak ditemukan halaman/link kebijakan privasi pada struktur rute dan halaman pendaftaran yang diperiksa. Skema memiliki TODO retensi booking (`schema.prisma:272`), audit (`:399`), dan dokumen (`:444`). Pendaftaran sudah meminta nomor dan dokumen identitas.

**Dampak:** pengguna tidak mempunyai jalur bantuan konkret atau penjelasan yang cukup mengenai tujuan, akses, masa simpan, dan penanganan data yang diminta.

**Perbaikan:** tetapkan pemilik layanan, email/nomor resmi, jam kerja dan target respons. Publikasikan penjelasan penggunaan data serta prosedur koreksi/penghapusan sesuai keputusan institusi. Lengkapi matriks akses, masa simpan, dan mekanisme pembersihan arsip/berkas. Ini temuan kesiapan produk dan pengelolaan data, bukan penetapan kepatuhan hukum.

**Selesai bila:** pengguna mengetahui kontak yang aktif dan pengelolaan datanya; petugas mempunyai prosedur nyata untuk menjalankan keputusan tersebut.

### 8. Backup produksi belum selaras dengan bentuk deployment

**Bukti:** `deploy/scripts/backup-db.sh:13` menarget database host lokal, sedangkan Compose tidak memublikasikan database ke host. Baris 15 mengambil berkas dari direktori checkout host, sedangkan Compose menggunakan named volume. Ketika direktori berkas tidak ada, blok backup storage dilewati tanpa menjadikan keseluruhan proses gagal.

**Dampak:** jika script dijalankan dari host menggunakan konfigurasi default Compose, koneksi database tidak sesuai dan lampiran dapat terlewat. Setelah berpindah ke S3, script tar direktori lokal juga tidak mencadangkan bucket.

**Perbaikan:** satukan runbook backup dengan topologi nyata; sertakan database dan semua dokumen privat. Wajibkan kegagalan bila sumber yang harus dicadangkan tidak tersedia. Tetapkan lokasi salinan terpisah, enkripsi, retensi, target kehilangan data dan waktu pemulihan. Repository sudah mempunyai utilitas backup/restore lain yang dapat dijadikan dasar; jangan menganggap semua script saling menggantikan.

**Selesai bila:** restore pada lingkungan kosong memulihkan booking, status pembayaran, dan berkas yang direferensikan, dengan catatan durasi dan pemeriksaan konsistensi.

## Perbaikan penting berikutnya — P2

| Area | Kekurangan / batas yang ditemukan | Hasil yang dituju |
|---|---|---|
| Persetujuan syarat | Checkbox pengajuan hanya state client; schema request/Booking yang diperiksa tidak mencatat versi syarat dan waktu penerimaan. | Tampilkan syarat resmi yang relevan dan simpan versi/referensi serta waktu penerimaan pada server. |
| Notifikasi | `notification.service.js` menyimpan notifikasi dalam aplikasi. Kegagalan hanya dicatat dan tidak memiliki antrean retry di service tersebut. SMTP yang ditemukan melayani auth. | Email status penting/pengingat tenggat sesuai kebutuhan, antrean pengiriman, retry dan pemantauan kegagalan. WhatsApp opsional. |
| Perlindungan penggunaan berlebihan | Limiter tersedia untuk auth, AI, dan analytics; tidak ditemukan limiter/quota khusus pengajuan dan upload pada alur yang ditinjau. | Batas pengajuan aktif/upload per akun dan periode, batas ukuran request sebelum parsing besar, serta pemantauan penyalahgunaan. |
| Konfigurasi aman | Compose produksi masih memiliki password database fallback dan beberapa secret tidak memakai validasi wajib `${VAR:?…}`. | Startup menolak konfigurasi secret yang kosong/tidak valid dan dokumentasi tidak mendorong penggunaan credential default. |
| Data resmi | UI masih mendukung fallback kapasitas/deskripsi/tarif/syarat yang belum ditetapkan. Ini kemampuan fallback, bukan bukti seluruh data database kosong. | Verifikasi inventaris, kapasitas, foto, tarif, tanggal berlaku dan syarat bersama pemilik layanan sebelum publikasi. |
| Kualitas rilis | CI sudah menjalankan unit test, lint, schema validation dan build, tetapi tidak menjalankan script integrasi/auth/booking/payment terisolasi yang tersedia. | Tambahkan pengujian lintas API/database dan browser yang menangkap masalah kontrak seperti pendaftaran identitas. |
| Observabilitas | Health endpoint memeriksa database; belum memverifikasi SMTP, storage, umur sukses job, atau antrean verifikasi. | Monitor tiap dependensi, alert yang diterima owner, log dengan request ID, serta panduan penanganan insiden. Jangan menaruh detail sensitif pada health publik. |
| UX dan aksesibilitas | Dashboard desktop menyingkat beberapa label metrik; audit kali ini belum membuktikan seluruh alur pada perangkat nyata, keyboard dan pembaca layar. | Label inti mudah dipahami, error terhubung ke field, fokus modal/drawer benar, dan uji alur pada HP serta desktop. |

## Temuan lama yang tidak diulang sebagai masalah aktif

Pencocokan kode menunjukkan kemajuan: daftar kredensial demo tidak ditemukan lagi di `auth-form.js`; hasil availability sekarang memakai key pilihan dan abort; draft menyimpan kemajuan dan tahap gagal; pencarian riwayat sudah mempunyai filter server; route pembayaran memeriksa kemampuan verifier; drawer memakai dialog native; target `main-content` berada pada isi shell; widget bantuan mengambang disembunyikan pada layar kecil. Wizard lama juga tidak ada lagi pada working tree.

Ini hasil inspeksi kode, bukan pernyataan bahwa seluruh regresi browser sudah diuji. Keberadaan atau penghapusan akun demo pada database produksi tetap perlu diperiksa pada lingkungan tujuan.

## Tambahan setelah alur inti stabil — P3

- Rekap operasional: tingkat pemakaian, pendapatan sewa terverifikasi, waktu penyelesaian review, dan ekspor bila dibutuhkan pelaporan. Trafik pengunjung yang sudah ada mengukur hal berbeda.
- Metadata berbagi, sitemap dan aturan indexing halaman publik; halaman akun/petugas tidak ditujukan untuk hasil pencarian.
- MFA untuk petugas sesuai kebutuhan institusi.
- Pengingat acara dan ekspor kalender bila terbukti dibutuhkan pengguna.

Dark mode, aplikasi native, payment gateway, SSO kampus dan AI yang lebih kompleks dapat dipertimbangkan sesudahnya. Tidak perlu menjadikannya penghambat pembukaan layanan transfer manual yang sudah teruji.

## Urutan pengerjaan dan gerbang rilis

1. **Perbaiki pendaftaran:** upload identitas nyata atau sederhanakan form, selaraskan kategori akun dan status verifikasinya, hilangkan pesan sukses yang tidak benar.
2. **Satukan deployment:** storage produksi, routing Nginx/Compose, validasi secret, scheduler expiry dan akses HTTPS.
3. **Lengkapi layanan:** instruksi pembayaran, SOP pembatalan/refund, kontak aktif, syarat resmi, pengelolaan data dan data katalog yang disahkan.
4. **Buktikan keandalan:** backup/restore database + dokumen, SMTP/S3 nyata, monitoring dan uji beban yang sesuai perkiraan penggunaan.
5. **Jalankan UAT staging:** pendaftar umum, mahasiswa baru, dosen/pegawai baru, ADMIN, approver, verifier dan petugas gedung. Uji dari pendaftaran sampai pengembalian, termasuk akses silang akun/gedung, respons jaringan hilang, bukti lewat tenggat, tarif berubah, upload gagal dan pemulihan layanan.

Layanan layak dibuka bertahap setelah seluruh temuan P1 ditutup atau ditangani melalui prosedur nyata yang diuji dan disetujui pemilik proses. Simpan bukti UAT, penanggung jawab layanan, hasil restore, serta prosedur rollback. Tidak ada implementasi aplikasi atau data bisnis yang diubah dalam audit ini; file ini adalah keluaran analisis.

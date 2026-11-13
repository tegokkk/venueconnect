# Audit alur setiap role — 12 November 2026

> Status tindak lanjut: enam temuan di bawah sudah diperbaiki dan diuji ulang. Lihat [laporan perbaikan dan bukti verifikasi](28-perbaikan-alur-role-2026-11-12.md). Isi audit ini dipertahankan sebagai rekaman kondisi sebelum perbaikan.

## Kesimpulan

**Belum seluruh alur sesuai.** Siklus bisnis utama berhasil melalui handler API dan database terisolasi, tetapi pembatasan pembacaan lintas gedung, akses proposal, jalur UI APPROVER, penugasan approver, dan konsistensi tombol perlu diperbaiki. Penyelesaian booking juga masih dapat melewati serah-terima.

Mahasiswa, dosen/pegawai dan umum adalah **kategori pemohon**. Role teknis yang diperiksa adalah MEMBER, ADMIN, APPROVER, PAYMENT_VERIFIER dan BUILDING_OFFICER. Pendaftaran publik boleh memiliki daftar role kosong; akses pemohon tetap melalui sesi serta kepemilikan booking. Pemeriksaan memakai baseline implementasi dan keputusan proyek, bukan pengesahan SOP institusi.

## Metode dan batas pengujian

- Script `backend/scripts/audit-role-flows-isolated.mjs` membuat schema PostgreSQL serta storage sementara, menjalankan route handlers dengan fixture akun terpisah, lalu membersihkan semuanya.
- **63 pemeriksaan positif lulus**, dan tiga siklus bisnis selesai: mahasiswa dengan revisi, dosen/pegawai melalui persetujuan, serta umum melalui pembayaran.
- Uji negatif mencakup pemohon tanpa sesi, pemohon mengakses data orang lain, pemalsuan kategori, role yang salah, approver/petugas gedung yang salah, pembayaran dan penyelesaian penggunaan.
- Temuan akses lintas gedung diuji sebagai pengamatan terpisah; script tetap mencetak temuan yang benar-benar direproduksi. Hasil positif tidak berarti seluruh kontrol akses lulus.
- UI ditinjau dari source menu, redirect, capability, form dan kondisi render. Tidak menguji klik browser serta cookie nyata untuk semua role pada sesi ini. Server lokal port 3000/3001 tidak aktif ketika pemeriksaan HTTP dicoba; kegagalan koneksi tersebut tidak dihitung sebagai bug aplikasi.
- Mekanisme verifikasi identitas baru telah diuji terisolasi pada pekerjaan sebelumnya. Audit ini tidak mengulang seluruh pengujian identitas maupun SMTP/S3 produksi.
- Tidak mengubah aturan aplikasi atau data bisnis pada audit ini. Keluaran baru hanya script audit dan laporan ini.

## Matriks alur per pengguna

| Pengguna | Alur yang berlaku di implementasi | Penilaian |
|---|---|---|
| Pengunjung tanpa akun | Katalog/jadwal/prosedur/bantuan publik; masuk/daftar untuk transaksi. API pengajuan pribadi dan operator menolak sesi kosong. | Akses dasar sesuai berdasarkan kode dan uji negatif handler; UI publik live belum diuji ulang. |
| Mahasiswa | Daftar/verifikasi email → permohonan kategori internal → otorisasi → DRAFT → proposal PDF → SUBMITTED → review ADMIN → revisi bila diminta → konfirmasi ADMIN → serah-terima/pengembalian → selesai oleh ADMIN. | Siklus pengajuan dan revisi sampai selesai lulus. Pemberian akses proposal kepada approver gedung lain belum sesuai. |
| Dosen/pegawai | Akun internal terotorisasi → SUBMITTED → review ADMIN → FORWARD → AWAITING_APPROVAL → approver yang ditugaskan atau override ADMIN → CONFIRMED → operasional → selesai. | API lulus; UI approver dan pengaturan assignment approver menghambat penggunaan mandiri. |
| Umum/eksternal | Akun email terverifikasi → quote tarif → SUBMITTED → review ADMIN → persetujuan → AWAITING_PAYMENT → catat referensi/unggah bukti → verifikasi BLU → CONFIRMED → operasional → selesai. | Siklus API dengan data uji lulus. Produksi sengaja belum dibuka karena informasi resmi ditunda. Ketergantungan pada approver terkena hambatan UI yang sama. |
| ADMIN Rumah Tangga | Verifikasi kategori akun, penugasan, master data, pemeriksaan awal/revisi/penolakan, konfirmasi mahasiswa, routing/override persetujuan, penyelesaian penggunaan. | Sebagian sesuai. ADMIN murni tidak memverifikasi pembayaran atau mencatat kunci—pembatasan API ini bekerja. Form assignment approver dan kontrol penyelesaian perlu dibenahi. |
| APPROVER | Menerima antrean yang ditugaskan untuk gedungnya, memutuskan persetujuan/penolakan dosen/pegawai dan sewa. | Tindakan API dibatasi gedung dan lulus, tetapi UI peran murni terputus serta pembacaan proposal terlalu luas. |
| PAYMENT_VERIFIER / BLU | Mengelola tarif/fasilitas sesuai izin yang ada; melihat bukti dan memverifikasi/menolak pembayaran sewa. | Verifikasi dan akses bukti lulus. Shared UI masih dapat menawarkan pemeriksaan/keputusan yang memerlukan ADMIN atau APPROVER. Ringkasan bukan ringkasan sewa khusus. |
| BUILDING_OFFICER / penjaga | Melihat penggunaan sesuai gedung tugas, mencatat penyerahan/pengembalian kunci dan kondisi; penutupan akhir dilakukan ADMIN. | Tindakan kunci dan endpoint penggunaan khusus dibatasi gedung. Daftar/detail/ringkasan operator umum belum dibatasi; shared detail juga menampilkan tindakan ADMIN. |

## Bukti siklus yang berhasil

### Mahasiswa

Pembuatan menghasilkan DRAFT. Submit tanpa proposal ditolak 400. Upload PDF privat dan submit berhasil. ADMIN dapat meminta revisi, mahasiswa mengganti dokumen serta mengirim ulang, lalu ADMIN mengonfirmasi langsung tanpa langkah APPROVER. Petugas yang ditugaskan mencatat penyerahan dan pengembalian; ADMIN menutup penggunaan menjadi COMPLETED.

### Dosen/pegawai

Pembuatan langsung menghasilkan SUBMITTED. ADMIN melakukan START_REVIEW lalu FORWARD. Antrean APPROVER A berisi booking gedung A. APPROVER B ditolak 403 ketika mencoba menyetujui booking gedung A; APPROVER A berhasil mengonfirmasi. Siklus kunci dan penutupan akhir berhasil.

### Umum

Pembuatan menggunakan quote dan konfirmasi versi tarif. Persetujuan dengan tenggat menghasilkan AWAITING_PAYMENT. Pemohon mencatat referensi serta mengunggah bukti. ADMIN murni ditolak 403 saat mencoba verifikasi, dan ditolak 404 saat mencoba mengunduh bukti. Verifier dapat mengunduh dan memverifikasi; booking menjadi CONFIRMED, lalu siklus penggunaan selesai.

### Pembatasan yang sudah benar

- Sesi kosong tidak dapat membaca booking pribadi atau antrean operator: 401.
- Pemohon umum tidak dapat mengklaim kategori mahasiswa: 400.
- Pemohon lain tidak dapat membaca detail booking milik orang lain: 404.
- MEMBER tidak dapat membuka daftar operator: 403.
- Verifier tidak dapat melakukan review ADMIN: 403.
- Petugas gedung A tidak dapat menyerahkan kunci untuk gedung B: 403.
- ADMIN tanpa role BUILDING_OFFICER tidak dapat mencatat penyerahan kunci: 403.
- Petugas tanpa role ADMIN tidak dapat menyelesaikan booking: 403.
- ADMIN tidak dapat menutup booking ketika kunci sudah diserahkan tetapi belum dikembalikan: 409.
- Petugas tidak dapat membuka antrean identitas: 403.
- Pemohon dapat membatalkan pengajuan sendiri sebelum masuk tahap yang tidak dapat dibatalkan.

## Temuan yang perlu diperbaiki

### ROLE-01 — P1 — Pembacaan operator tidak mengikuti assignment gedung

**Direproduksi:** akun BUILDING_OFFICER yang hanya ditugaskan ke gedung A menerima booking gedung B pada daftar, dapat membaca detail beserta email pemohon B, dan melihat booking B pada bagian perhatian ringkasan. Semua memberikan respons 200.

**Penyebab:** route daftar, detail dan summary hanya memeriksa apakah akun memiliki salah satu role operator. Identitas aktor tidak diteruskan sebagai scope ke query. Filter `buildingId` pada daftar merupakan input klien, bukan pembatasan kewenangan. Endpoint penggunaan khusus dan tindakan kunci justru sudah menggunakan assignment, sehingga batas antarendpoint berbeda.

**Lokasi:** `backend/src/app/api/v1/admin/bookings/route.js:20`, `backend/src/app/api/v1/admin/bookings/[id]/route.js:10`, `backend/src/app/api/v1/admin/bookings/summary/route.js:7`, `backend/src/server/services/booking.service.js:39` dan `:193`.

**Perbaikan yang diperlukan:** buat scope server yang sama untuk list, summary, kalender operator, detail dan data konflik. ADMIN boleh global sesuai kewenangannya; approver/petugas mengikuti assignment. Tetapkan secara eksplisit data yang diperlukan BLU dan batasi field pribadi sesuai tugasnya. Parameter klien harus mempersempit scope, tidak dapat memperluasnya.

**Kriteria selesai:** petugas A tidak mendapat booking/data pemohon B melalui route operator mana pun, walaupun mengubah filter atau memakai ID yang sudah diketahui. Metrik dan kalender juga hanya menghitung data yang boleh diakses.

### ROLE-02 — P1 — APPROVER dapat mengunduh proposal di luar gedung tugas

**Direproduksi:** APPROVER A dapat mengunduh proposal mahasiswa untuk gedung B dengan respons 200, meskipun hanya ditugaskan ke gedung A. Kontrol tindakan approve lintas gedung sudah benar, tetapi kontrol dokumen berbeda.

**Penyebab:** `backend/src/server/services/booking-document.service.js:78` mengizinkan setiap akun dengan role ADMIN atau APPROVER; tidak memeriksa gedung atau penugasan permohonan.

**Perbaikan yang diperlukan:** gunakan scope booking yang sama pada unduhan. Tentukan apakah approver memang memerlukan proposal mahasiswa yang disetujui langsung oleh ADMIN. Jika tidak diperlukan, jangan memberikan akses hanya karena role APPROVER.

**Kriteria selesai:** pemilik dapat mengunduh; petugas pemeriksa yang berhak dapat mengunduh; role/gedung lain ditolak dengan respons yang tidak membocorkan keberadaan berkas. Audit unduhan tetap tercatat.

### ROLE-03 — P1 — UI APPROVER murni terputus

**Bukti source:** `frontend/src/app/(operator)/persetujuan/page.js:4` mengalihkan ke `/admin/peminjaman`, sedangkan `frontend/src/lib/auth-navigation.mjs` tidak mengizinkan APPROVER murni membuka tujuan itu. Menu operator tidak mempunyai pintasan `/persetujuan`; APPROVER murni praktis mendapat Dashboard dan Notifikasi. Dashboard memperlakukannya seperti cabang ADMIN untuk sebagian kartu/daftar.

**Dampak:** API persetujuan bekerja, tetapi approver yang masuk lewat UI normal tidak memiliki antrean kerja yang sesuai. Akun gabungan ADMIN + APPROVER dapat menyamarkan masalah ini saat demo.

**Perbaikan yang diperlukan:** pulihkan antrean khusus APPROVER, menu, tujuan sesudah login dan kartu dashboard yang mengarah ke antrean yang diizinkan. Jika role APPROVER memang hendak dihapus dari proses, sederhanakan pula status FORWARD dan kebijakan backend; jangan membiarkan UI dan mesin status berbeda.

**Kriteria selesai:** akun dengan hanya APPROVER dapat login → melihat antrean gedung tugas → membuka detail yang diizinkan → menyetujui/menolak tanpa melewati halaman yang ditolak.

### ROLE-04 — P1 — ADMIN tidak dapat mengelola assignment APPROVER melalui form

**Bukti:** `frontend/src/app/(operator)/admin/penugasan/page.js:10` hanya menyediakan `BUILDING_OFFICER` dalam pilihan peran. API `backend/src/app/api/v1/admin/assignments/route.js` mendukung APPROVER dan BUILDING_OFFICER.

**Dampak:** backend membutuhkan assignment APPROVER untuk keputusan non-ADMIN, tetapi ADMIN tidak dapat menambah assignment tersebut dari form. Pada instalasi baru tanpa seed demo, provisioning ADMIN hanya membuat role ADMIN; routing dosen/sewa dapat menolak FORWARD dengan “No approver role is configured” jika APPROVER belum pernah dibuat melalui API/prosedur lain. Kondisi instalasi baru ini merupakan inferensi dari source provisioning dan routing, bukan langkah tambahan yang dijalankan pada database bisnis.

**Perbaikan yang diperlukan:** sediakan pengelolaan assignment APPROVER dan tampilkan status gedung yang belum mempunyai penanggung jawab keputusan. Validasi akun aktif, kategori pegawai, email terverifikasi dan pencabutan sesi tetap dipertahankan.

### ROLE-05 — P2 — Tombol shared UI belum mengikuti capability

**Bukti:** `frontend/src/components/admin/admin-bookings-manager.js:647` menampilkan tindakan Mulai Tinjauan/Tolak berdasarkan status tanpa memeriksa ADMIN. Komponen dipakai oleh dashboard BLU dan operator lain. Pada detail, bagian review (`booking-detail-view.js:974`), approval (`:804`) dan tombol selesai (`:953`) bergantung pada `adminMode`/status, bukan seluruh capability aktor. `adminMode` berarti memakai detail operator, bukan bukti bahwa pengguna mempunyai role ADMIN.

**Dampak:** BLU/penjaga/approver dapat ditawari tombol yang akan ditolak API. Uji negatif membuktikan penolakan backend bekerja; masalah ini adalah alur dan kejelasan UI, bukan bukti izin tulis berhasil dilewati.

**Perbaikan yang diperlukan:** pisahkan `canReview`, `canApprove`, `canVerifyPayment`, `canRecordKeys`, `canComplete`, dan scope booking. Gunakan aturan yang sama pada menu, kartu, aksi cepat dan detail. Panel penggunaan khusus sudah memeriksa role untuk kunci/penutupan dan dapat dijadikan acuan.

### ROLE-07 — P1 — Booking dapat ditutup tanpa serah-terima

**Direproduksi:** ADMIN mengubah booking yang jadwalnya masih di masa depan dan belum memiliki record serah-terima menjadi COMPLETED, respons 200.

**Penyebab:** `backend/src/server/services/usage.service.js:275` hanya menolak jika record handover **ada** dan kunci belum kembali. Ketiadaan record justru lolos. UI juga menyediakan tindakan selesai saat belum ada record.

**Dampak:** siklus penyerahan/pengembalian dapat dilewati dan slot booking yang masih direncanakan dapat dilepaskan karena status sudah terminal. Ini berbeda dari penutupan setelah pengembalian yang memang lulus pengujian.

**Perbaikan yang diperlukan:** normalnya penutupan memerlukan bukti pengembalian. Jika penutupan tanpa penggunaan, no-show, atau pengecualian administratif diperlukan, sediakan aksi/status dan alasan tersendiri dengan audit. Kebijakan waktu pelaksanaan/pengecualian perlu disepakati, bukan disamakan dengan COMPLETED normal.

## Catatan tambahan

`approval.service.js:357` memilih semua pengguna aktif dengan role APPROVER sebagai penerima notifikasi penerusan, tanpa filter assignment gedung. Antrean keputusan sendiri sudah terfilter gedung. Selaraskan penerima notifikasi dengan penanggung jawab agar petugas tidak menerima pekerjaan di luar tugasnya.

Produksi yang belum menerima informasi pembayaran/kontak/masa simpan tetap sengaja menahan pengajuan sesuai pekerjaan sebelumnya. Penundaan tersebut bukan bug role dan tidak diubah dalam audit ini.

## Urutan perbaikan yang disarankan

1. Tutup pembacaan lintas gedung dan unduhan proposal yang tidak berhak (ROLE-01 dan ROLE-02).
2. Pulihkan alur APPROVER dan pengelolaan assignment dari UI (ROLE-03 dan ROLE-04).
3. Perketat penutupan normal serta pisahkan pengecualian administratif (ROLE-07).
4. Selaraskan capability tombol, dashboard dan penerima notifikasi (ROLE-05 dan catatan tambahan).

Sesudah perubahan, ulangi pengujian dengan akun satu role masing-masing serta akun gabungan, lalu uji klik browser memakai cookie nyata di staging. Jangan menggunakan keberhasilan akun demo ADMIN + APPROVER sebagai pengganti pengujian peran terpisah.

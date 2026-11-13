# Perbaikan enam temuan alur role — 12 November 2026

Enam temuan pada [audit per role](27-audit-alur-per-role-2026-11-12.md) telah diperbaiki pada checkout lokal. Perbaikan ini tidak membutuhkan migrasi database tambahan. Belum dilakukan deployment produksi atau perubahan role akun nyata.

## Perubahan dan hasil

| Temuan | Perbaikan | Verifikasi |
|---|---|---|
| ROLE-01 — Akses operator lintas gedung | Scope server dipakai pada daftar, detail, ringkasan, kalender, konflik jadwal, pilihan gedung dan pembacaan blokir. Filter klien selalu digabung dengan scope. | Gedung asing dan operator tanpa penugasan tidak mengembalikan booking di luar kewenangan; filter tidak dapat memperluas akses. |
| ROLE-02 — Proposal lintas gedung | Unduhan proposal oleh APPROVER harus sesuai assignment gedung dan bukan DRAFT. Pemilik dan ADMIN tetap dapat mengakses sesuai kewenangan. | Unduhan proposal gedung lain dan draft ditolak 404 sebelum pembacaan storage. |
| ROLE-03 — UI APPROVER terputus | `/persetujuan` menjadi antrean nyata; login, menu, dashboard dan tautan detail tersedia bagi APPROVER murni. | Login dengan cookie nyata → antrean → detail → keputusan persetujuan berhasil pada browser lokal. |
| ROLE-04 — Assignment APPROVER tidak tersedia | Form penugasan menyediakan Pejabat Penyetuju. Penerusan membutuhkan approver aktif, email terverifikasi dan penugasan gedung; notifikasi hanya untuk penerima yang memenuhi syarat. | API penugasan dan keputusan akun baru berhasil; penerusan tanpa approver ditolak 409, lalu berhasil sesudah penugasan. Pilihan form diperiksa di browser. |
| ROLE-05 — Tombol tidak sesuai kewenangan | Server mengirim capabilities berdasarkan role, gedung, status dan penerima langkah persetujuan. Daftar/detail mengikuti capabilities; tautan kunci dan form blokir juga mengikuti izin. | BLU tidak mendapat review/approval/complete; APPROVER hanya mendapat keputusan yang menjadi tugasnya; petugas tidak mendapat tindakan ADMIN. |
| ROLE-06 — Penyelesaian melewati penggunaan | Penyelesaian oleh ADMIN mensyaratkan catatan penyerahan dan pengembalian kunci serta waktu mulai yang sudah lewat. Aturan diterapkan pada API dan UI. | Tanpa catatan, belum kembali, atau jadwal masa depan ditolak 409 dan status tetap CONFIRMED; penggunaan yang memenuhi syarat dapat menjadi COMPLETED. |

## Kebijakan scope yang diterapkan

- ADMIN dapat membaca seluruh booking operator.
- APPROVER membaca booking non-draft pada gedung penugasannya. Tindakan keputusan juga memeriksa langkah PENDING pertama dan penerima langkah tersebut.
- BUILDING_OFFICER membaca booking CONFIRMED/COMPLETED pada gedung tugasnya.
- PAYMENT_VERIFIER membaca penyewaan non-draft lintas gedung untuk pekerjaan BLU. Akses master gedung/tarif mengikuti kewenangan yang sudah ada.
- Akun dengan beberapa role memperoleh gabungan scope masing-masing; tindakan tetap diperiksa secara terpisah. ADMIN tanpa role petugas tidak mendapat tindakan pencatatan kunci, dan ADMIN tanpa role verifier tidak mendapat verifikasi pembayaran.
- Akun tanpa penugasan yang relevan memperoleh scope kosong. Pencabutan penugasan berlaku pada pembacaan dan tindakan berikutnya.

## Pengujian

- `npm run test:roles-isolated`: **107 pemeriksaan lulus**, tanpa temuan tersisa. Tiga siklus: mahasiswa dengan revisi, dosen/pegawai dengan persetujuan, dan umum dengan pembayaran sampai penyelesaian.
- Unit backend: **24/24**; unit frontend: **11/11**. Termasuk scope kosong, role gabungan, penerima keputusan, redirect aman dan syarat penyelesaian.
- Lint backend/frontend lulus. Build produksi kedua aplikasi lulus dengan output terpisah `.next-release-check`, termasuk pemeriksaan TypeScript frontend. Backend masih mencetak log `api.unhandled_error` ketika probe prerender menyentuh handler dinamis; proses build berakhir 0 dan smoke runtime produksi lulus. Perilaku pencatatan tersebut sudah ada sebelum perbaikan role ini.
- Uji konsistensi booking, masa tunggu pembayaran dan smoke produksi juga lulus pada rangkaian validasi pekerjaan ini.
- Regression role ditambahkan ke CI agar enam masalah tidak muncul kembali.

Pengujian integrasi memakai schema PostgreSQL, storage dan akun sintetis terisolasi. Pengujian browser menggunakan server lokal dengan cookie login nyata pada schema uji yang sama. Server, schema, berkas kredensial sintetis dan storage sementara sudah dibersihkan setelah pengujian. Tanggal fixture dimundurkan hanya untuk mensimulasikan kegiatan yang telah berjalan; data bisnis nyata tidak diubah.

## Bukti browser

- [Antrean APPROVER](assets/role-fixes-2026-11-12/approver-queue.jpg)
- [Hasil keputusan APPROVER tanpa tindakan ADMIN/kunci](assets/role-fixes-2026-11-12/approver-confirmed.jpg)
- [Daftar sewa BLU tanpa tombol review ADMIN](assets/role-fixes-2026-11-12/verifier-rental.jpg)
- [Kalender petugas hanya satu gedung tugas](assets/role-fixes-2026-11-12/officer-scope.jpg)
- [Pilihan Pejabat Penyetuju pada form penugasan](assets/role-fixes-2026-11-12/admin-approver-assignment.jpg)

Browser memeriksa empat role operator pada viewport desktop. Pengujian ini bukan pengesahan SOP institusi dan tidak mencakup pengujian layanan eksternal produksi. Data rekening, kontak, jam layanan, refund dan retensi yang diminta untuk dilewati tetap ditunda; pembatas aktivasi produksi dari pekerjaan sebelumnya tetap berlaku.

# Audit menyeluruh VenueConnect — 3 November 2026

## Kesimpulan

Selain autentikasi yang belum aktif, aplikasi masih memiliki bug integrasi frontend–backend dan pekerjaan kesiapan produksi. Build yang berhasil dan tampilan yang tidak overflow belum membuktikan alur peminjaman/penyewaan siap digunakan secara operasional.

Audit ini membaca implementasi frontend, API, validasi, layanan booking/persetujuan/pembayaran/dokumen/notifikasi, kalender, storage, AI, dan dokumentasi operasi. Pemeriksaan browser terbatas pada layanan publik dan keadaan tanpa sesi. Tidak ada transaksi, perubahan role, migrasi, pengiriman pesan AI, atau perubahan data bisnis dilakukan. Temuan statis dibedakan dari hasil reproduksi browser dan pekerjaan yang memerlukan kebijakan institusi.

P1 = harus ditutup sebelum transaksi produksi. P2 = penting bagi keandalan, kejelasan, atau aksesibilitas. Daftar ini bukan klaim audit penetrasi atau sertifikasi aksesibilitas.

## Temuan implementasi

### A01 — P1: Pilihan fasilitas tidak tersimpan

**Bukti kode:** `frontend/src/app/pinjam/[slug]/booking-wizard.js:41` menyimpan `requestedFacilityIds` dalam state; baris 575–599 menyediakan pilihan dan baris 685–694 menampilkannya pada ringkasan. Payload `createBooking` pada baris 80–88 tidak memuat pilihan tersebut. `backend/src/server/validations/booking.validation.js` juga tidak menerima fasilitas; skema Booking belum mempunyai relasi permintaan fasilitas.

**Dampak:** ketika inventaris fasilitas terisi, pengguna dapat mengira fasilitas pilihannya telah diajukan padahal petugas tidak menerima pilihan itu. Pada katalog lokal yang diperiksa, inventaris fasilitas masih kosong sehingga masalah ini belum terlihat sebagai transaksi aktual.

**Perbaikan:** tentukan apakah fasilitas hanya informasi atau permintaan nyata. Untuk permintaan nyata, validasi kepemilikan fasilitas terhadap gedung, simpan dalam transaksi, dan tampilkan pada detail pemohon/operator. Uji round-trip pilihan sampai detail tersimpan.

### A02 — P1: Kalender menghilangkan konteks penyewaan

**Reproduksi browser:** buka `/gedung/gedung-gsg?purpose=rental`, tekan tombol kalender “Ajukan Peminjaman”; tujuan akhirnya `/pinjam/gedung-gsg` dengan H1 “Formulir Peminjaman Gedung”.

**Bukti kode:** `availability-calendar.js:20` tidak menerima `purpose`; handler baris 206–210 tidak meneruskannya. Detail mengirim hanya `buildingId`. Route `/pengajuan/baru` melakukan redirect tanpa jenis layanan. Wizard default ke loan untuk gedung yang mendukung peminjaman.

**Perbaikan:** teruskan purpose sepanjang detail → kalender → redirect → wizard, gunakan label CTA sesuai layanan. Tanggal yang dipilih juga belum diteruskan; jadikan pengisian awal bila itu perilaku yang diinginkan. Uji GSG yang mendukung kedua layanan serta gedung sewa saja.

### A03 — P1: Tarif ringkasan dan tarif tersimpan dapat berbeda

**Bukti kode:** wizard baris 58 mengambil tarif bookable pertama dari data publik. `building.repository.js` memfilter tarif berdasarkan waktu sekarang dan mengurutkan nominal. `booking.service.js:141` memilih tarif berdasarkan `startsAt`, lalu mengurutkan `validFrom` terbaru dan ID. Payload tidak membawa identitas penawaran/tarif yang dikonfirmasi pengguna.

**Dampak bersyarat:** bila tarif berubah sebelum acara atau terdapat beberapa tarif aktif, nominal yang dilihat sebelum submit dapat berbeda dari snapshot booking. Ini risiko yang diturunkan dari kode, bukan transaksi salah tagih yang telah direproduksi.

**Perbaikan:** sediakan penawaran tarif berdasarkan tanggal/durasi dengan ID/versi; validasi ulang saat submit dan minta konfirmasi ulang jika berubah. Uji batas pergantian periode tarif. Tarif per unit, tambahan kursi, dan beberapa ruang masih berstatus informasi sesuai `docs/15-inventaris-peminjaman-penyewaan.md`; belum ada alur pemesanan/kuantitas lengkap untuk semuanya.

### A04 — P1: Tenggat pembayaran dan pelepasan slot belum tersambung utuh

**Bukti kode:** `decideApproval` pada `frontend/src/lib/api-client.js` hanya mengirim note. Halaman persetujuan tidak meminta tenggat. API mendukung `paymentDueAt`/`paymentTtlHours`, tetapi `approval.service.js:93` membiarkan tenggat null bila opsi kosong. Pemindaian expiry hanya mengambil tenggat `<= cutoff`; booking null tidak terpilih. Status `AWAITING_PAYMENT` tetap memblokir jadwal.

**Dampak:** approval melalui UI dapat menahan slot tanpa batas waktu otomatis. Skrip expiry yang tersedia membatasi target ke database lokal; tidak ditemukan konfigurasi penjadwalan produksi di repository yang diperiksa.

**Perbaikan:** sahkan aturan tenggat, wajibkan deadline valid pada approval rental, tampilkan tenggat ke pemohon, dan jalankan worker terjadwal dengan monitoring. Uji pelepasan slot, retry, dan kompetisi dengan verifikasi pembayaran.

### A05 — P1: Kasus batas expiry/pembayaran belum konsisten

**Bukti kode:**

- `approval.service.js:106`: bila TTL melampaui waktu acara, fallback memakai satu jam sebelum acara. Acara yang mulai kurang dari satu jam lagi dapat menghasilkan deadline di masa lalu.
- `booking-expiry.service.js:40`: pemeriksaan tenggat hanya berjalan bila nilainya ada; expiry satu booking tanpa tenggat tetap dapat berjalan meskipun `force=false`.
- `payment.service.js`: pencatatan dan verifikasi memeriksa status tetapi tidak deadline. Jika worker expiry terlambat, pembayaran melewati tenggat masih bisa diproses.

**Perbaikan:** tetapkan aturan pembayaran terlambat dan bukti yang sedang diperiksa, kemudian gunakan aturan waktu yang sama pada approval, pembayaran, dan expiry. Uji deadline null, sebelum/tepat/sesudah batas, acara kurang dari satu jam lagi, dan balapan worker/verifier. Jangan otomatis menganggap semua pembayaran terlambat harus ditolak tanpa keputusan pemilik proses.

### A06 — P1: Penyimpanan dokumen produksi belum tersedia

**Bukti:** `backend/src/server/storage/storage-provider.js` hanya mengimplementasikan penyimpanan lokal; `createStorageProvider()` melempar error pada `NODE_ENV=production`.

**Dampak:** menambahkan login saja belum membuat proposal mahasiswa dan bukti pembayaran bisa diunggah/diunduh pada produksi.

**Perbaikan:** implementasikan storage privat sesuai infrastruktur, kontrol akses, lifecycle, backup dan restore. Saat ini validasi PDF memeriksa ukuran/MIME/ekstensi serta magic bytes, bukan pemeriksaan malware atau integritas PDF penuh. Cleanup file yatim hanya mencatat warning bila penghapusan gagal; perlu mekanisme rekonsiliasi. Kebijakan retensi berkas terminal juga belum diimplementasikan sebagai pekerjaan terjadwal.

### A07 — P1: Kewenangan petugas belum dibatasi per gedung

**Bukti:** `UsageService.getAdminUsage()` membaca seluruh booking CONFIRMED tanpa actor/scope gedung; guard membedakan role global. UI serah-terima sendiri menyebut assignment per gedung belum aktif. Approval sudah memeriksa assignee/role, tetapi itu tidak sama dengan pembatasan semua operasi menurut gedung.

**Perbaikan:** tetapkan matriks kewenangan, terapkan filter dan pemeriksaan pada read maupun write di server, kemudian uji petugas gedung A terhadap data dan tindakan gedung B. Ini pekerjaan otorisasi, terpisah dari sekadar form login.

### A08 — P2: Notifikasi dapat hilang tanpa pengiriman ulang

**Bukti:** `notification.service.js:5` menangkap kegagalan insert dan hanya `console.warn`. Layanan bisnis umumnya memanggilnya setelah transaksi selesai. Tidak ditemukan outbox/retry untuk pengiriman yang gagal.

**Dampak:** keputusan berhasil tersimpan tetapi pemberitahuannya bisa tidak pernah muncul. Saat ini implementasi notifikasi adalah inbox dalam aplikasi; kanal email/WA tidak boleh dianggap tersedia.

**Perbaikan:** catat event pemberitahuan secara transaksional, proses ulang secara idempoten, pantau kegagalan; tentukan kanal dan reminder tenggat yang memang dibutuhkan.

### A09 — P2: Pengajuan baru belum memiliki kunci idempotensi

**Bukti:** `booking.service.js` selalu membuat referensi baru; payload create tidak memiliki request key. Wizard menyimpan ID draft mahasiswa hanya setelah respons create diterima.

**Dampak bersyarat:** jika server berhasil menyimpan tetapi respons terputus, retry dapat membuat pengajuan kedua, khususnya status DRAFT/SUBMITTED yang belum mengunci slot.

**Perbaikan:** simpan kunci idempotensi per pemohon/pengajuan dan kembalikan hasil sebelumnya pada retry. Uji respons hilang setelah commit; tombol disabled saja tidak menutup kasus ini.

### A10 — P2: Konten publik mengklaim kesiapan melebihi bukti

**Terlihat di browser dan kode:** detail GSG menampilkan “Aktif & Terverifikasi” (`page.js:239`) dan “Pencatatan resmi terintegrasi BPU Polinela” (`:418`), sedangkan kapasitas, inventaris fasilitas, dan syarat resmi masih menunggu konfirmasi. Register dokumen belum membuktikan pengesahan/integrasi itu.

**Perbaikan:** pisahkan status aktif katalog dari verifikasi institusi; hapus/ubah klaim yang belum terbukti. Lengkapi kapasitas, fasilitas, syarat, kontak, izin foto dan pemetaan ruang fisik berdasarkan sumber yang disahkan. Foto CB/QB/Sakura sekarang sudah ada sebagai berkas; keberadaan berkas bukan bukti izin atau validasi kontennya.

### A11 — P2: Aksesibilitas dan konsistensi UI belum tuntas

**Terbukti:** `/bantuan` merender dua elemen dengan `id="assistant-question"` karena panel inline dan widget global memakai ID tetap (`assistant-panel.js:154–156`). Penghitungan DOM browser menghasilkan 2. Label widget berpotensi merujuk field panel lain.

**Terlihat dari kode:** beberapa pesan operator masih menyebut `NEXT_PUBLIC_DEV_USER_ID` dan role teknis; klaim checklist bahwa seluruh jargon sudah dibersihkan tidak sesuai. Pada error pemuatan wizard, “Kembali ke katalog” masih mengarah `/`, bukan `/gedung` (`pinjam/[slug]/page.js`). Tombol AI besar yang mengambang perlu diuji terhadap CTA dan fokus di ponsel; audit ini belum menyatakan seluruh kontrol bebas tertutup. Animasi canvas juga perlu pengujian reduced motion tersendiri.

**Perbaikan:** gunakan ID unik per panel, seragamkan pesan sesuai pengguna, benarkan tujuan tautan, audit keyboard/zoom/landscape/kontras di semua state. Tidak ditemukan overflow horizontal pada sampel ponsel yang diperiksa, tetapi pengujian itu tidak membuktikan aksesibilitas menyeluruh.

### A12 — P2: Penanganan gangguan API belum seragam

**Bukti:** `api-client.js:20–42` tidak menetapkan timeout default dan langsung memanggil `response.json()`. Error HTML dari proxy dapat menjadi SyntaxError tanpa klasifikasi status API yang diharapkan. Beberapa pemanggil memasang signal sendiri, tetapi bukan jaminan untuk semua operasi.

**Perbaikan:** tetapkan timeout/abort yang sesuai operasi, tangani respons non-JSON, pertahankan status/request ID, dan sediakan retry aman khusus operasi yang idempoten. Uji jaringan lambat, 502 HTML, response terpotong, dan navigasi saat request berjalan.

## Kelengkapan produk dan operasi

### A13 — P1 sebelum operasional: SOP pembayaran dan pengecualian belum lengkap

Pembayaran manual, bukti privat, penolakan, dan verifikasi sudah memiliki implementasi. Namun rekening/verifier/tenggat resmi, penanganan pembatalan setelah persetujuan, refund, dan pengecualian belum menjadi alur lengkap yang disahkan. `cancelBooking()` hanya menerima DRAFT, SUBMITTED, UNDER_REVIEW, REVISION_REQUESTED; tidak ditemukan alur refund API. Jangan menganggap payment gateway wajib—yang diperlukan adalah proses yang dipilih dan lengkap, termasuk prosedur manual bila disahkan.

### A14 — P2: Asisten AI belum memiliki sumber prosedur resmi

`assistant.service.js:99–106` mengembalikan `available:false` untuk tool prosedur. Limiter bersama berbasis database **sudah ada** dan production fail-closed bila konfigurasi belum siap; catatan lama bahwa limiter belum dibuat sudah tidak mutakhir. Tetap perlu uji provider nyata, evaluasi ketepatan jawaban, keputusan privasi/retensi, monitoring dan batas biaya operasional. Audit ini tidak mengirim prompt ke provider atau membuktikan konfigurasi produksi aktif.

### A15 — P1 sebelum rilis: Bukti operasional dan pengujian masih belum lengkap

Skrip backup/restore dan health endpoint tersedia. Repository yang diperiksa belum memberikan bukti staging aktif, jadwal backup produksi, alert kegagalan, latihan pemulihan staging dengan target RPO/RTO, konfigurasi deployment/TLS/origin final, load test, serta UAT bersama petugas/pemohon. Tidak ditemukan workflow CI dalam inventaris repository yang diperiksa. Ketiadaan bukti repository bukan bukti bahwa infrastruktur eksternal pasti tidak ada.

Ada tes integrasi development dan expiry; audit ini **tidak menjalankan ulang** skrip tersebut karena menulis ke database development yang sedang digunakan dan bukan database uji terisolasi. Perlu menjalankannya di lingkungan terpisah, termasuk konkurensi slot, izin lintas pengguna/gedung, upload gagal, pembayaran, serah-terima, dan expiry.

### A16 — P2: Checklist dan laporan lama tidak dapat dijadikan bukti kelulusan

`TASK LIST.md` mencentang UI-05 meski isinya hanya fallback data belum terverifikasi; UI-15 hanya membuktikan akses ditolak; UI-16 dicentang walau autentikasi belum aktif; UI-17 menyebut siap dipresentasikan, bukan walkthrough bersama peserta. `docs/19-pengerjaan-ui-2026-11-03.md` sendiri mengakui sejumlah pengujian belum selesai.

`docs/SECURITY.md` berisi hasil historis dependency yang tidak sama dengan pemeriksaan saat ini. Gunakan laporan audit ini sebagai temuan baru; checklist lama tidak diubah diam-diam. Buka kembali item yang belum memenuhi kriteria, lampirkan tanggal, skenario, lingkungan, hasil, dan bukti penerimaan.

## Pemeriksaan yang dijalankan

| Pemeriksaan | Hasil dan batasan |
| --- | --- |
| Lint frontend | Lulus `npm run lint` pada audit ini. |
| Lint backend | Lulus `npm run lint`; lint src/test/config juga lulus. |
| Unit test backend | 9/9 lulus: kategori pemohon, privasi/limiter AI, validasi PDF dan storage lokal. |
| Tes frontend | 3/3 lulus: kalender WIB, lintas hari, batas rentang dan input rusak. |
| Build backend | Lulus pada audit ini. |
| Build frontend | Lulus pada perbaikan UI sebelumnya dalam percakapan ini; kode aplikasi tidak diubah selama audit. |
| Audit dependency | `npm audit` penuh dan `npm audit --omit=dev`: 0 temuan frontend dan backend pada 3 November 2026. Ini hasil database advisory npm, bukan bukti bebas seluruh celah. JSON audit penuh disimpan di `tmp/frontend-audit-2026-11-03.json` dan `tmp/backend-audit-2026-11-03.json`. |
| Browser 375 × 812 | Beranda, katalog, detail GSG, daftar, jadwal, bantuan, wizard, admin gedung, notifikasi diperiksa secara terarah. Sampel pengukuran dokumen tidak overflow horizontal. Tidak ada klaim seluruh tabel/dialog/state telah diuji. |
| Reproduksi khusus | Kalender rental GSG berpindah ke wizard loan; dua ID field chat pada halaman bantuan. |
| Belum diuji ulang | Transaksi terautentikasi lintas peran, integrasi DB, provider AI nyata, load/stress, pembaca layar lengkap, browser lain, backup/restore staging, dan UAT institusi. |

## Urutan pengerjaan yang disarankan

1. **Benarkan kontrak pengajuan:** A01 fasilitas, A02 konteks layanan, A03 tarif, A04–A05 tenggat/expiry, A09 retry create.
2. **Tutup kesiapan transaksi produksi:** A06 storage, A07 otorisasi per gedung, A13 SOP pengecualian; jalankan bersama implementasi autentikasi.
3. **Rapikan informasi dan interaksi:** A10 konten, A11 aksesibilitas/tautan, A12 gangguan API; A08 notifikasi andal.
4. **Buktikan kesiapan rilis:** A14 sumber/evaluasi AI, A15 staging/CI/monitoring/restore/UAT, dan A16 bukti checklist yang jujur.

Tidak ada persentase kesiapan diberikan karena cakupan dan bukti kelulusan seluruh requirement belum tersedia. Prioritas di atas didasarkan pada dampak terhadap data dan transaksi pengguna.

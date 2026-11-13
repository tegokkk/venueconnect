# Kredensial Akun Pengujian — VenueConnect Polinela

Dokumen ini berisi daftar resmi akun pengujian untuk sistem peminjaman dan penyewaan gedung **VenueConnect Politeknik Negeri Lampung**, disusun berdasarkan struktur hak akses (RBAC) pada basis data lokal pengujian.

---

## 1. Akun Pengelola dan Operator Kampus

Gunakan akun-akun berikut untuk menguji alur kerja administratif dan operasional fasilitas kampus:

| Peran (Role)               | Kode Role          | Nama Tampilan            | Email                    | Kata Sandi             | Halaman Utama                                                 |
| :------------------------- | :----------------- | :----------------------- | :----------------------- | :--------------------- | :------------------------------------------------------------ |
| **Pengelola Rumah Tangga** | `ADMIN`            | Pengelola (Rumah Tangga) | `admin@polinela.ac.id`   | `AdminPolinela2026!`   | [`/admin`](http://localhost:3000/admin)                       |
| **Pemberi Persetujuan**    | `APPROVER`         | Pengelola (Rumah Tangga) | `admin@polinela.ac.id`   | `AdminPolinela2026!`   | [`/persetujuan`](http://localhost:3000/persetujuan)           |
| **Badan Layanan Umum**     | `PAYMENT_VERIFIER` | BLU (Badan Layanan Umum) | `blu@polinela.ac.id`     | `BluPolinela2026!`     | [`/admin/pembayaran`](http://localhost:3000/admin/pembayaran) |
| **Petugas Gedung**         | `BUILDING_OFFICER` | Penjaga Gedung           | `penjaga@polinela.ac.id` | `PenjagaPolinela2026!` | [`/admin/handover`](http://localhost:3000/admin/handover)     |

> [!NOTE]
> Akun `admin@polinela.ac.id` memegang peran ganda (`ADMIN` dan `APPROVER`) untuk memfasilitasi pengujian alur verifikasi berkas awal sekaligus pengambilan keputusan akhir persetujuan.

---

## 2. Akun Pemohon (Sivitas Akademika dan Masyarakat Umum)

Gunakan akun-akun berikut untuk menguji alur pengajuan peminjaman internal maupun penyewaan eksternal:

| Kategori Akun         | Kode Kategori   | Layanan Utama                                                  | Email                               | Kata Sandi             | Halaman Utama                                   |
| :-------------------- | :-------------- | :------------------------------------------------------------- | :---------------------------------- | :--------------------- | :---------------------------------------------- |
| **Mahasiswa**         | `MAHASISWA`     | Peminjaman internal kemahasiswaan (wajib proposal PDF dan KTM) | `mahasiswa@students.polinela.ac.id` | `Mahasiswa2026!`       | [`/dashboard`](http://localhost:3000/dashboard) |
| **Dosen dan Teknisi** | `DOSEN_PEGAWAI` | Peminjaman internal kegiatan tridharma/jurusan/unit kerja      | `sivitas@polinela.ac.id`            | `SivitasPolinela2026!` | [`/dashboard`](http://localhost:3000/dashboard) |
| **Masyarakat Umum**   | `UMUM`          | Penyewaan gedung berbayar sesuai tarif resmi BLU               | `umum@gmail.com`                    | `UmumPolinela2026!`    | [`/dashboard`](http://localhost:3000/dashboard) |

---

## 3. Matriks Tugas dan Alur Kerja Antar-Peran

Berikut adalah ringkasan pembagian tanggung jawab di setiap tahapan pengajuan:

```mermaid
flowchart LR
    A["Pemohon (Ajukan Kegiatan)"] --> B["Rumah Tangga - ADMIN (Periksa Berkas & Jadwal)"]
    B -->|Mahasiswa| C["Disetujui / Selesai Verifikasi"]
    B -->|Dosen / Umum| D["Approver (Persetujuan)"]
    D --> E["Terkonfirmasi / Tunggu Bayar"]
    E -->|Sewa Umum| F["BLU (Verifikasi Bayar)"]
    E -->|Pinjam Internal| G["Penjaga Gedung (Serah Kunci)"]
    F --> G
    G --> H["Admin (Tutup / Selesai)"]
```

### Rincian Tanggung Jawab Operasional

1. **Pengelola Rumah Tangga (`admin@polinela.ac.id`)**
   - **Tinjauan Awal (`SUBMITTED`)**: Memeriksa kelengkapan berkas permohonan (_Mulai Tinjau_ atau _Tolak_).
   - **Pemberian Keputusan / Penerusan (`UNDER_REVIEW`)**:
     - _Mahasiswa_: Berwenang langsung menyetujui (`CONFIRMED`) atau menolak (`REJECTED`).
     - _Dosen dan Umum_: Berwenang meneruskan ke tahap persetujuan instansi (`Ke Approver`).
   - **Penyelesaian Akhir (`COMPLETED`)**: Menutup status kegiatan setelah kunci dikembalikan oleh Penjaga Gedung.

2. **Approver (`admin@polinela.ac.id`)**
   - Membuka menu [`/persetujuan`](http://localhost:3000/persetujuan) untuk memeriksa permohonan bertatus `AWAITING_APPROVAL`.
   - Memberikan keputusan persetujuan resmi (_Setujui_ atau _Tolak_).

3. **Badan Layanan Umum / BLU (`blu@polinela.ac.id`)**
   - Membuka menu [`/admin/pembayaran`](http://localhost:3000/admin/pembayaran) untuk memeriksa referensi pembayaran dan mengunduh bukti transfer sewa luar kampus.
   - Melakukan verifikasi (_Verifikasi & Konfirmasi_ atau _Tolak Referensi_).
   - Mengelola master tarif resmi sewa gedung luar kampus melalui [`/admin/gedung`](http://localhost:3000/admin/gedung).

4. **Penjaga Gedung (`penjaga@polinela.ac.id`)**
   - Membuka menu [`/admin/handover`](http://localhost:3000/admin/handover) dan [`/admin/jadwal`](http://localhost:3000/admin/jadwal).
   - Mencatat penyerahan kunci saat check-in beserta kondisi awal fasilitas.
   - Mencatat pengembalian kunci saat check-out beserta catatan pemeriksaan akhir ruangan.

5. **Pemohon (`mahasiswa@...`, `sivitas@...`, `umum@...`)**
   - Memeriksa jadwal ketersediaan gedung melalui katalog fasilitas.
   - Membuat pengajuan peminjaman (internal) atau penyewaan (eksternal).
   - Memantau perkembangan status, mengunggah revisi berkas jika diminta, atau mengunggah bukti bayar sewa.

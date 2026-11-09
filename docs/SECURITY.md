# Catatan audit keamanan dependency

Pemeriksaan diulang pada 14 Oktober 2026 dengan `npm audit --json` dan `npm audit --omit=dev --json` pada `backend/` dan `frontend/`. Audit penuh masing-masing tetap melaporkan lima entri `high` pada satu rantai dependency lint yang sama; audit tanpa dependency development masing-masing bersih. [Advisory GitHub](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) masih mencantumkan `Patched versions: None`, dan registry npm melaporkan versi `braces` terbaru `3.0.3`.

## Pembaruan Next.js — 30 Oktober 2026

`next` dan `eslint-config-next` dinaikkan dari `16.4.0` ke `16.4.1` pada frontend dan backend. Next.js mengonfirmasi `16.4.1` sebagai versi patch untuk jalur 16.4 setelah tiga advisori 14 Oktober, termasuk dua RCE kritis. Lihat [pengumuman resmi Next.js](https://nextjs.org/blog/nextjs-security-update-october-14-2026) dan advisory [GHSA-673q-mjm6-r5xr](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr), [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw), dan [GHSA-p3m5-59mp-jv5r](https://github.com/vercel/next.js/security/advisories/GHSA-p3m5-59mp-jv5r).

Verifikasi 30 Oktober: `npm ls next eslint-config-next` menampilkan `16.4.1` untuk keduanya di kedua aplikasi. `npm audit --omit=dev` frontend melaporkan nol kerentanan. Audit yang sama pada backend masih menemukan tiga advisory runtime lain: `fast-uri` (moderate), `undici` (high), dan `zod` (high). Ketiganya belum ditangani oleh pembaruan Next.js dan memerlukan remediasi dependency terpisah.

## Hasil

| Area | Full audit | Audit tanpa dependency development |
| --- | --- | --- |
| Backend | 5 high; rantai `eslint-config-next` → `@next/eslint-plugin-next` → `fast-glob` → `micromatch` → `braces` | 0 vulnerability |
| Frontend | 5 high; rantai yang sama | 0 vulnerability |

Advisory yang dilaporkan adalah [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), denial of service akibat pola bersarang dalam `braces`, dengan rentang terdampak `<=3.0.3`. Lockfile memakai `braces@3.0.3`; pada 14 Oktober 2026 advisory tetap mencantumkan belum ada versi perbaikan. Jadi belum ada versi `braces` yang dapat dipasang untuk menutup advisory ini.

`npm audit` menyarankan `eslint-config-next@14.2.35`, yang akan menurunkan major dari Next.js 16 ke Next.js 14. Downgrade framework lint hanya untuk menghilangkan laporan tidak diterapkan karena berisiko membuat toolchain tidak cocok. Advisory berada pada rantai lint/development dan tidak muncul pada audit dependency production (`--omit=dev`); hal ini mengurangi paparan runtime aplikasi, tetapi tidak menghilangkan risiko pada mesin pengembang/CI.

## Tindak lanjut

- Periksa kembali advisory setelah rilis upstream baru dan sebelum setiap rilis aplikasi.
- Perbarui ESLint/Next.js hanya melalui perubahan versi yang kompatibel dan review hasil build.
- Batasi CI yang menjalankan lint pada kode tepercaya; jangan menjalankan pola glob dari input pengguna.
- Task remediation tetap terbuka sampai dependency upstream yang diperbaiki tersedia atau pemilik rilis menyetujui pengecualian risiko tertulis.

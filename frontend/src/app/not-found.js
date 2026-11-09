import Link from 'next/link';
import { Compass, Home, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-16 sm:px-6">
      <section className="w-full max-w-lg overflow-hidden rounded-[24px] border border-[#E1E5E1] bg-white p-8 text-center shadow-2xs sm:p-12">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#17191B] text-white">
          <Compass size={26} aria-hidden="true" />
        </div>

        <span className="text-xs font-bold uppercase tracking-wider text-[#245C4D]">
          Galat 404 · Halaman Tidak Ditemukan
        </span>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17191B] sm:text-3xl">
          Tautan Tidak Ditemukan
        </h1>

        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#626A6C]">
          Halaman yang Anda tuju mungkin telah dipindahkan atau alamat URL yang dimasukkan kurang tepat.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
          >
            <Home size={16} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
          <Link
            href="/gedung"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            <Search size={16} className="text-[#245C4D]" aria-hidden="true" />
            <span>Jelajahi Katalog Gedung</span>
          </Link>
        </div>
      </section>
    </div>
  );
}

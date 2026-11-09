'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl items-center justify-center px-4 py-12">
      <section role="alert" className="w-full rounded-[24px] border border-[#991B1B]/25 bg-white p-8 text-center shadow-2xs sm:p-10">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#991B1B]">VenueConnect Polinela</p>
        <h1 className="mb-3 text-2xl font-bold text-[#17191B]">Halaman gagal dimuat</h1>
        <p className="mb-6 text-sm leading-relaxed text-[#626A6C]">
          Terjadi gangguan saat menampilkan halaman ini. Silakan coba muat ulang atau kembali ke katalog gedung.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17191B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F3336]"
          >
            Coba lagi
          </button>
          <Link
            href="/gedung"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2]"
          >
            Kembali ke katalog
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function CatalogLoading() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8" role="status" aria-live="polite">
      <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E1E5E1] bg-[#F4F5F2] px-4 py-2 text-sm font-semibold text-[#17191B]">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#245C4D]" aria-hidden="true" />
        <span>Memuat katalog gedung dan fasilitas…</span>
      </div>
      <div aria-hidden="true" className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white p-3">
            <div className="aspect-[4/3] animate-pulse rounded-[16px] bg-[#F4F5F2]" />
            <div className="space-y-3 p-3">
              <div className="h-5 w-2/3 animate-pulse rounded-full bg-[#E1E5E1]" />
              <div className="h-4 w-full animate-pulse rounded-full bg-[#F4F5F2]" />
              <div className="h-10 w-full animate-pulse rounded-full bg-[#F4F5F2]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import Image from 'next/image';
import { Building2 } from 'lucide-react';
import { getBuildingPhoto } from '@/lib/building-photo';

export default function BuildingPhoto({
  slug,
  name,
  priority = false,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  className = '',
  imageClassName = '',
  showPreviewNote = false
}) {
  const photo = getBuildingPhoto(slug);

  if (!photo) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#1D252A] p-6 text-center text-white ${className}`}
        role="img"
        aria-label={`Visual katalog untuk ${name || 'gedung kampus'} (foto dokumentasi belum tersedia)`}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-12"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px)',
            backgroundSize: '28px 28px'
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white">
          <Building2 size={20} aria-hidden="true" />
        </div>
        <p className="relative z-10 mt-3 text-sm font-semibold tracking-tight text-white">
          {name || 'Fasilitas Kampus Polinela'}
        </p>
        <span className="relative z-10 mt-1.5 inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-[11px] font-medium text-white/80">
          Foto ruang sedang didokumentasikan
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#F4F5F2] ${className}`}>
      <Image
        src={photo.src}
        alt={photo.alt || `Foto ${name || 'gedung kampus Polinela'}`}
        fill
        priority={priority}
        sizes={sizes}
        style={{ objectPosition: photo.objectPosition || 'center 60%' }}
        className={`object-cover ${imageClassName}`}
      />
      {showPreviewNote ? (
        <span className="absolute bottom-3 right-3 z-10 rounded-full border border-white/20 bg-[#17191B]/80 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
          Foto dokumentasi gedung
        </span>
      ) : null}
    </div>
  );
}

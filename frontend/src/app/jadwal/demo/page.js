import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { CalendarDemo } from '@/components/ui/demo';
import { Button } from '@/components/ui/button';

export const metadata = {
  title: 'Demo FullScreen Calendar | VenueConnect Polinela',
  description: 'Tampilan interaktif komponen FullScreen Calendar dengan data dummy acara.',
};

export default function CalendarDemoPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <Sparkles size={13} />
              Komponen Kalender Interaktif
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Demo Kalender Layar Penuh</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pratinjau antarmuka kalender modern dengan simulasi agenda dan jadwal peminjaman.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button asChild variant="outline" className="gap-2 border-slate-300">
            <Link href="/jadwal">
              <ArrowLeft size={16} />
              <span>Kembali ke Jadwal Gedung</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm">
        <CalendarDemo />
      </div>
    </div>
  );
}

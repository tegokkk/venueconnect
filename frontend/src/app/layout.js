import { Inter } from 'next/font/google';
import Link from 'next/link';
import { Suspense } from 'react';

import AppShell from '@/components/app-shell';
import WebsiteTrafficTracker from '@/components/website-traffic-tracker';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/palette.css';
import '@fullcalendar/react/themes/classic/theme.css';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: {
    default: 'VenueConnect Polinela | Layanan Peminjaman & Sewa Gedung',
    template: '%s',
  },
  description: 'Sistem informasi peminjaman dan penyewaan gedung serta fasilitas Politeknik Negeri Lampung',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className="scroll-smooth">
      <body className={`${inter.className} bg-[#F4F5F2] text-[#17191B]`}>
        {/* Skip to Content for Accessibility */}
        <Link
          href="#main-content"
          className="sr-only fixed left-4 top-4 z-[100] rounded-full bg-[#17191B] px-5 py-3 text-sm font-semibold text-white shadow-xl ring-2 ring-[#245C4D] focus:not-sr-only focus:outline-none"
        >
          Lewati ke konten utama
        </Link>

        <AppShell>{children}</AppShell>
        <Suspense fallback={null}><WebsiteTrafficTracker /></Suspense>
      </body>
    </html>
  );
}

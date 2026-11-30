import localFont from 'next/font/local';
import { Suspense } from 'react';

import AppShell from '@/components/app-shell';
import WebsiteTrafficTracker from '@/components/website-traffic-tracker';
import SessionCacheBoundary from '@/components/session-cache-boundary';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/palette.css';
import '@fullcalendar/react/themes/classic/theme.css';
import './globals.css';

const inter = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
});

export const metadata = {
  title: {
    default: 'VenueConnect Polinela | Layanan Peminjaman & Sewa Gedung',
    template: '%s',
  },
  description: 'Sistem informasi peminjaman dan penyewaan gedung serta fasilitas Politeknik Negeri Lampung',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" data-scroll-behavior="smooth" className="scroll-smooth" suppressHydrationWarning>
      <body className={`${inter.className} bg-[#F4F5F2] text-[#17191B]`} suppressHydrationWarning>
        {/* Skip to Content for Accessibility */}
        <a
          href="#main-content"
          className="sr-only fixed left-4 top-4 z-[100] rounded-full bg-[#17191B] px-5 py-3 text-sm font-semibold text-white shadow-xl ring-2 ring-[#245C4D] focus:not-sr-only focus:outline-none"
        >
          Lewati ke konten utama
        </a>

        <SessionCacheBoundary><AppShell>{children}</AppShell></SessionCacheBoundary>
        <Suspense fallback={null}><WebsiteTrafficTracker /></Suspense>
      </body>
    </html>
  );
}

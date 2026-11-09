'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { createNavigationTracker, sendPageview } from '@/lib/traffic-tracker.mjs';

let trackNavigation;

export default function WebsiteTrafficTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    try {
      trackNavigation ||= createNavigationTracker({ storage: window.localStorage, send: sendPageview, uuid: () => crypto.randomUUID() });
      // Share visitor/session identifiers across tabs where Web Locks is supported.
      if (navigator.locks?.request) {
        void navigator.locks.request('venueconnect:traffic', () => trackNavigation(pathname)).catch(() => {});
      } else {
        void trackNavigation(pathname);
      }
    } catch { /* Tracking may be unavailable in privacy-restricted browsers. */ }
  }, [pathname]);
  return null;
}

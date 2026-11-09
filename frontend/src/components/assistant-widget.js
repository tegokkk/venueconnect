"use client";

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import AssistantPanel from '@/app/bantuan/assistant-panel';
import { LiveOrb } from '@/components/ui/live-orb';

export default function AssistantWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const lastActiveElementRef = useRef(null);

  useEffect(() => {
    function handleOpenEvent(event) {
      if (event?.detail?.source) {
        lastActiveElementRef.current = event.detail.source;
      } else {
        lastActiveElementRef.current = document.activeElement;
      }
      setOpen(true);
    }

    window.addEventListener('open-assistant', handleOpenEvent);
    return () => window.removeEventListener('open-assistant', handleOpenEvent);
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeWidget();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  function closeWidget() {
    setOpen(false);
    if (lastActiveElementRef.current && typeof lastActiveElementRef.current.focus === 'function') {
      lastActiveElementRef.current.focus();
      lastActiveElementRef.current = null;
    } else {
      triggerRef.current?.focus();
    }
  }

  // Hide floating widget on /bantuan because the inline assistant is already visible there
  if (pathname === '/bantuan') {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      <div
        id="assistant-popup"
        hidden={!open}
        role="dialog"
        aria-modal="false"
        aria-label="Jendela Bantuan Asisten AI"
        className={`${!open ? 'hidden ' : ''}animate-scale-in w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-[22px] border border-[#E1E5E1] bg-white shadow-2xl transition-all`}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-[#17191B] px-5 py-3.5 text-white">
          <div className="flex items-center gap-3">
            <LiveOrb
              variant="webgl"
              size={36}
              colors={['#245C4D', '#86EFAC', '#38BDF8']}
              interactive={true}
              blink={true}
            />
            <div>
              <p className="text-sm font-bold tracking-tight">Asisten VenueConnect</p>
              <p className="text-xs text-white/75">Panduan gedung, jadwal &amp; persyaratan</p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={closeWidget}
            aria-label="Tutup jendela bantuan AI"
            className="grid min-h-11 min-w-11 h-11 w-11 place-items-center rounded-full text-white/85 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Panel Container */}
        <div className="max-h-[min(70vh,36rem)] overflow-y-auto overscroll-contain">
          <AssistantPanel instanceId="widget" />
        </div>
      </div>

      {/* Floating LiveOrb Launcher Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) {
            closeWidget();
          } else {
            lastActiveElementRef.current = triggerRef.current;
            setOpen(true);
          }
        }}
        aria-expanded={open}
        aria-controls="assistant-popup"
        aria-label={open ? 'Tutup bantuan AI' : 'Buka bantuan AI'}
        title={open ? 'Tutup Asisten VenueConnect' : 'Tanya Asisten VenueConnect'}
        className="group relative flex items-center gap-2.5 rounded-full border border-[#E1E5E1]/80 bg-white/90 p-1.5 pr-4 shadow-[0_14px_34px_-10px_rgba(23,25,27,0.32)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-[#245C4D] hover:bg-white focus-visible:outline-2 focus-visible:outline-[#245C4D]"
      >
        <LiveOrb
          variant="webgl"
          size={44}
          colors={['#245C4D', '#7DD3C7', '#17191B']}
          interactive={true}
          blink={true}
          className="drop-shadow-xs transition-transform duration-200 group-hover:scale-105"
        />
        <span className="text-xs font-extrabold tracking-wider text-[#17191B]">
          CHAT BOT
        </span>
      </button>
    </div>
  );
}

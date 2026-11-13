'use client';

import { useEffect, useRef } from 'react';

export default function WorkspaceDrawer({ id, label, onDismiss, children }) {
  const dialogRef = useRef(null);
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) dismissRef.current();
    };

    if (desktop.matches) {
      dismissRef.current();
      return;
    }

    dialog.showModal();
    dialog.querySelector('button')?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    desktop.addEventListener('change', closeOnDesktop);

    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const controls = [...event.currentTarget.querySelectorAll('a[href], button:not([disabled])')]
          .filter((element) => element.getClientRects().length > 0);
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first && last) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last && first) {
          event.preventDefault();
          first.focus();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) onDismiss();
        }
      }}
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-68 max-w-[85vw] overflow-y-auto overscroll-contain border-0 bg-[#17191B] text-white shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex min-h-full flex-col justify-between">{children}</div>
    </dialog>
  );
}


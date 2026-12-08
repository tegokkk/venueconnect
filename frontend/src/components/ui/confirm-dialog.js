'use client';

import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, Info } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  variant = 'destructive',
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const cancelBtnRef = useRef(null);
  const previousFocusRef = useRef(null);
  const busyRef = useRef(busy);
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    busyRef.current = busy;
    onCancelRef.current = onCancel;
  }, [busy, onCancel]);

  useEffect(() => {
    if (!open) return undefined;

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 10);

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!busyRef.current) {
          onCancelRef.current?.();
        }
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const isDestructive = variant === 'destructive';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#17191B]/60 p-4 backdrop-blur-[2px] animate-fade-in"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onCancel?.();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[22px] border border-[#E1E5E1] bg-white p-5 sm:p-6 shadow-xl animate-scale-in"
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              isDestructive
                ? 'bg-[#FEE2E2] text-[#991B1B]'
                : 'bg-[#17191B] text-white'
            }`}
            aria-hidden="true"
          >
            {isDestructive ? <AlertTriangle size={20} /> : <Info size={20} />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base sm:text-lg font-bold text-[#17191B]">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#626A6C]">
                {description}
              </p>
            ) : null}
          </div>
        </div>

        {children ? <div className="mt-4">{children}</div> : null}

        <div className="mt-5 sm:mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 border-t border-[#E1E5E1] pt-4">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-full border border-[#E1E5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#17191B] hover:bg-[#F4F5F2] disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy || confirmDisabled}
            onClick={onConfirm}
            aria-disabled={confirmDisabled || busy}
            className={`inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${
              isDestructive
                ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
                : 'bg-[#17191B] hover:bg-[#2F3336]'
            }`}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}


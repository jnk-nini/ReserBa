"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// A panel that rises from the bottom of a phone screen, over a dark backdrop.
// Escape and a tap outside close it, the page behind stops scrolling, and
// focus goes into the panel and back to the button that opened it.
//
// It is an ordinary fixed element, not a <dialog>: on Android Chrome a modal
// <dialog> was placed against a taller viewport than the bottom bar, so the
// bottom of the sheet was cut off there. It is drawn straight into <body>
// because a blurred or transformed parent (the top bar has a backdrop filter)
// would make "fixed" mean "inside that parent".
//
// shortcut: Tab can still leave the sheet for the page behind it. Add a focus
// trap if keyboard use on a phone ever matters.
export default function Sheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="no-print fixed inset-0 z-50">
      <div className="absolute inset-0 animate-fade-in bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="absolute inset-x-0 bottom-0 max-h-[85dvh] animate-sheet-in overflow-y-auto rounded-t-3xl bg-surface text-ink shadow-high outline-none"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

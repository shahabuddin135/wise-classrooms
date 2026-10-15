"use client";

import { useEffect, useRef } from "react";
import { X } from "@/components/icons";

/**
 * Accessible modal built on the native <dialog> element — free focus trapping,
 * Escape-to-close, and an inert background. Renders a titled card.
 *
 * Kept (as `Modal`) for the simple `open / onClose / title` call sites. New UI
 * uses the shadcn Dialog and Sheet primitives in ./dialog and ./sheet.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={onClose}
      aria-label={title}
      className="max-h-[85dvh] overflow-hidden"
    >
      {open ? (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b px-5 py-3">
            <h2 className="font-semibold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-y-auto p-5">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

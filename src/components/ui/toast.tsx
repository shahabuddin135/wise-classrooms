"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Info, X } from "@/components/icons";

type ToastKind = "success" | "error" | "info";
type Toast = { id: number; message: string; kind: ToastKind };

let listeners: ((t: Toast) => void)[] = [];
let counter = 0;

/** Show a transient message. Call from anywhere: toast("Saved.", "success"). */
export function toast(message: string, kind: ToastKind = "info") {
  const t: Toast = { id: ++counter, message, kind };
  listeners.forEach((l) => l(t));
}

const STYLE: Record<ToastKind, { Icon: typeof Info; className: string }> = {
  success: { Icon: CheckCircle2, className: "text-success" },
  error: { Icon: XCircle, className: "text-danger" },
  info: { Icon: Info, className: "text-primary" },
};

/** Mounted once (in the root layout). Renders queued toasts, bottom-center. */
export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const l = (t: Toast) => {
      setToasts((cur) => [...cur, t]);
      setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== t.id)), 4500);
    };
    listeners.push(l);
    return () => { listeners = listeners.filter((x) => x !== l); };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-100 flex flex-col items-center gap-2 px-4"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((t) => {
        const s = STYLE[t.kind];
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm animate-fade-up items-start gap-2.5 rounded-xl border bg-card px-4 py-3 text-sm shadow-elev2"
          >
            <s.Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.className}`} aria-hidden />
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((cur) => cur.filter((x) => x.id !== t.id))}
              aria-label="Dismiss"
              className="-mr-1 rounded-full p-0.5 text-muted-foreground hover:bg-muted"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

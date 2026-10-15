"use client";

import { toast as sonner } from "sonner";

/**
 * App toasts, backed by Sonner (via the shadcn Toaster in ./sonner).
 *
 * `toast(message, kind)` keeps the signature every existing caller uses. Sonner
 * adds what the old hand-rolled toaster couldn't do: stacking, swipe-to-dismiss,
 * and action buttons — which is what makes "Deleted. Undo" possible for
 * optimistic deletes.
 */

type ToastKind = "success" | "error" | "info" | "warning";

export function toast(message: string, kind: ToastKind = "info") {
  switch (kind) {
    case "success":
      return sonner.success(message);
    case "error":
      return sonner.error(message);
    case "warning":
      return sonner.warning(message);
    default:
      return sonner.info(message);
  }
}

/**
 * A toast with an Undo button. The action runs only if the person clicks it
 * before the toast closes, so callers apply the change immediately and pass the
 * reversal here.
 */
export function toastWithUndo(message: string, onUndo: () => void, durationMs = 6000) {
  return sonner(message, {
    duration: durationMs,
    action: { label: "Undo", onClick: onUndo },
  });
}

export { Toaster } from "./sonner";

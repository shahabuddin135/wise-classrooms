"use client";

/**
 * Tool — adapted from Vercel AI Elements (registry.ai-sdk.dev, Apache-2.0).
 *
 * The original shows raw JSON inputs and outputs in a code block, which suits a
 * developer console. Students and teachers just need to see what the assistant
 * looked up, so this renders a quiet one-line status ("Searched the course for
 * “loops” · 4 results") and keeps the details out of the way.
 */

import type { ReactNode } from "react";
import { CheckCircle2, Loader2, Search, XCircle } from "@/components/icons";
import { cn } from "@/lib/utils";

export type ToolState = "input-streaming" | "input-available" | "output-available" | "output-error" | string;

export function Tool({ state, label, detail, className }: { state: ToolState; label: ReactNode; detail?: ReactNode; className?: string }) {
  const running = state === "input-streaming" || state === "input-available";
  const failed = state === "output-error";
  return (
    <div className={cn("flex items-center gap-2 text-[12px] text-muted-foreground", className)} aria-live="polite">
      {running ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : failed ? (
        <XCircle className="size-3.5 text-danger" aria-hidden />
      ) : state === "output-available" ? (
        <CheckCircle2 className="size-3.5 text-success" aria-hidden />
      ) : (
        <Search className="size-3.5" aria-hidden />
      )}
      <span className="min-w-0 truncate">
        {label}
        {detail ? <span className="text-muted-foreground/80"> · {detail}</span> : null}
      </span>
    </div>
  );
}

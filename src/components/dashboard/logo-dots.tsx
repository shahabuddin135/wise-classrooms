import { cn } from "@/lib/utils";

/** The logo's four colours in its own order: blue, red, then yellow, green. */
export const LOGO_DOT = ["bg-logo-blue", "bg-logo-red", "bg-logo-yellow", "bg-logo-green"] as const;

/** The logo's mark in miniature: four dots in a square, decoration only. */
export function LogoDots({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-grid shrink-0 grid-cols-2 gap-[3px]", className)}>
      {LOGO_DOT.map((c) => (
        <span key={c} className={cn("size-[7px] rounded-full", c)} />
      ))}
    </span>
  );
}

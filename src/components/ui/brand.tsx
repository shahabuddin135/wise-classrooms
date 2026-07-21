import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Signature four-color logo mark — quiet, simple, a little playful. Scales
 * cleanly to any size (via SVG), so the header and the landing hero always
 * render the same mark.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid aspect-square grid-cols-2 grid-rows-2 gap-[9%] rounded-[26%] bg-card p-[16%] shadow-elev1 ring-1 ring-border",
        className
      )}
    >
      <span className="rounded-full bg-g-blue" />
      <span className="rounded-full bg-g-red" />
      <span className="rounded-full bg-g-yellow" />
      <span className="rounded-full bg-g-green" />
    </span>
  );
}

/** Compact wordmark. Stays small so a portal's own name can dominate. */
export function Brand({
  href = "/",
  className,
  withWordmark = true,
}: {
  href?: string;
  className?: string;
  withWordmark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-full text-sm font-semibold text-foreground/80 transition-colors hover:text-foreground",
        className
      )}
    >
      <LogoMark className="h-7 w-7" />
      {withWordmark ? <span className="tracking-tight">Wise Classrooms</span> : null}
    </Link>
  );
}

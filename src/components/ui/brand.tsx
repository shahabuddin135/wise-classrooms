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
        "inline-grid place-items-center rounded-[26%] bg-card p-[15%] shadow-elev1 ring-1 ring-border",
        className
      )}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <circle cx="29" cy="29" r="20" className="fill-g-blue" />
        <circle cx="71" cy="29" r="20" className="fill-g-red" />
        <circle cx="29" cy="71" r="20" className="fill-g-yellow" />
        <circle cx="71" cy="71" r="20" className="fill-g-green" />
      </svg>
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

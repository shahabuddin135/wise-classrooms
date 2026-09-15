import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Signature four-color logo mark — quiet, simple, a little playful. Scales
 * cleanly to any size (via SVG), so the header and the landing hero always
 * render the same mark.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <img src="https://res.cloudinary.com/dqkt0g0he/image/upload/v1784624940/wise-classrooms-logo_n3rt8x.png" alt="Wise Classrooms" className="h-9 w-auto drop-shadow-sm sm:h-11" />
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

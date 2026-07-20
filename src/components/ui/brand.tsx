import Link from "next/link";
import { cn } from "@/lib/utils";

/** Signature four-color logo mark — quiet, simple, a little playful. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid grid-cols-2 gap-[3px] rounded-[9px] bg-card p-[5px] shadow-elev1 ring-1 ring-border",
        className
      )}
    >
      <span className="block h-2 w-2 rounded-full bg-g-blue" />
      <span className="block h-2 w-2 rounded-full bg-g-red" />
      <span className="block h-2 w-2 rounded-full bg-g-yellow" />
      <span className="block h-2 w-2 rounded-full bg-g-green" />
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
      {withWordmark ? <span className="tracking-tight">Wise Portals</span> : null}
    </Link>
  );
}

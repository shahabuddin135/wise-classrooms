import Link from "next/link";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

/**
 * The Wise Classroom logo. Decorative (alt=""): it always sits beside the
 * wordmark or inside a link that already names the product.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="https://res.cloudinary.com/dqkt0g0he/image/upload/v1784624940/wise-classrooms-logo_n3rt8x.png"
      alt=""
      className={cn("h-9 w-auto drop-shadow-sm", className)}
    />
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
      aria-label={withWordmark ? undefined : BRAND.name}
      className={cn(
        "inline-flex items-center gap-2 rounded-full text-sm font-semibold text-foreground/80 transition-colors hover:text-foreground",
        className
      )}
    >
      <LogoMark className="h-7" />
      {withWordmark ? <span className="tracking-tight">{BRAND.name}</span> : null}
    </Link>
  );
}

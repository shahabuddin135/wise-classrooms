import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Category chips for a library page. Plain links (the filter lives in the URL),
 * so filtering is shareable, works without JavaScript, and the back button
 * behaves.
 */
export function CategoryFilter({
  basePath,
  categories,
  active,
}: {
  basePath: string;
  categories: string[];
  active: string | null;
}) {
  if (categories.length === 0) return null;
  const chip = (label: string, href: string, on: boolean) => (
    <Link
      key={label}
      href={href}
      aria-current={on ? "true" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-[13px] transition-colors",
        on
          ? "border-tone-fill bg-tone-fill font-semibold text-tone-on-fill"
          : "bg-card text-muted-foreground hover:border-tone-line hover:bg-tone-soft hover:text-tone"
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Filter by category" className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {chip("All", basePath, !active)}
      {categories.map((c) => chip(c, `${basePath}?category=${encodeURIComponent(c)}`, active === c))}
    </nav>
  );
}

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Previous / next paging as plain links — works without JavaScript, and a page
 * can be bookmarked or shared. Other query parameters (filters) are preserved.
 */
export function Pagination({
  page,
  pageCount,
  total,
  basePath,
  params = {},
  noun = "items",
  className,
}: {
  page: number;
  pageCount: number;
  total: number;
  basePath: string;
  params?: Record<string, string | undefined>;
  noun?: string;
  className?: string;
}) {
  if (pageCount <= 1) {
    return total > 0 ? (
      <p className={cn("mt-4 text-center text-xs text-muted-foreground", className)}>
        {total} {noun}
      </p>
    ) : null;
  }

  const href = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    if (p > 1) qs.set("page", String(p));
    const q = qs.toString();
    return q ? `${basePath}?${q}` : basePath;
  };

  const linkClass =
    "inline-flex h-8 items-center gap-1 rounded-md border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent";
  const disabledClass = "pointer-events-none opacity-40";

  return (
    <nav aria-label="Pagination" className={cn("mt-5 flex items-center justify-between gap-3", className)}>
      {page > 1 ? (
        <Link href={href(page - 1)} className={linkClass} rel="prev">
          <ChevronLeft className="size-4" aria-hidden /> Previous
        </Link>
      ) : (
        <span className={cn(linkClass, disabledClass)} aria-hidden>
          <ChevronLeft className="size-4" /> Previous
        </span>
      )}
      <p className="text-xs text-muted-foreground">
        Page {page} of {pageCount} · {total} {noun}
      </p>
      {page < pageCount ? (
        <Link href={href(page + 1)} className={linkClass} rel="next">
          Next <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span className={cn(linkClass, disabledClass)} aria-hidden>
          Next <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

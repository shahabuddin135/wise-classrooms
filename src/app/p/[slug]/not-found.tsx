import Link from "next/link";
import { Search } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * Something inside a classroom that is not there: a deleted class, an old
 * lesson link, an assignment that was removed.
 *
 * Without this, `notFound()` from a page inside the classroom rendered the
 * site-wide 404 inside the classroom shell, which showed as an almost empty
 * page. Here the sidebar stays, so the reader is still somewhere, and the page
 * says what happened and what to do next.
 */
export default function PortalNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Search className="size-6" aria-hidden />
      </span>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold">We couldn&apos;t find that</h1>
        <p className="text-pretty text-[14px] text-muted-foreground">
          It may have been removed, or the link may be out of date. Everything else in this classroom is still here.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild size="sm">
          <Link href="/me">Your classrooms</Link>
        </Button>
      </div>
    </div>
  );
}

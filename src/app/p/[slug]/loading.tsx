import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown while a classroom page loads. The sidebar and top bar belong to the
 * layout and stay on screen, so this only stands in for the page body —
 * navigating between sections never blanks the whole app.
 */
export default function PortalPageLoading() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-3.5 w-40" />
      <Skeleton className="mt-3 h-7 w-64 max-w-full" />
      <Skeleton className="mt-2 h-4 w-96 max-w-full" />
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-36 w-full rounded-lg" />
          <Skeleton className="h-56 w-full rounded-lg" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

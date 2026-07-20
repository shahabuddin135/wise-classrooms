import { Skeleton, TopBarSkeleton, CardsSkeleton } from "@/components/ui/skeleton";

export default function PortalLoading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-start gap-4">
          <Skeleton className="h-16 w-16 rounded-2xl" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-9 w-2/3 max-w-sm" />
            <Skeleton className="h-4 w-3/4 max-w-md" />
            <div className="flex gap-2 pt-1">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
          </div>
        </div>
        <Skeleton className="mb-6 h-10 w-full rounded-full" />
        <div className="lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-8">
          <div className="hidden lg:block">
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
          <CardsSkeleton count={4} />
        </div>
      </main>
    </>
  );
}

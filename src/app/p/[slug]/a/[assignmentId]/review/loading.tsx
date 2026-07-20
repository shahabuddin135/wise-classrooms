import { Skeleton, TopBarSkeleton, CardsSkeleton } from "@/components/ui/skeleton";

export default function ReviewLoading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-3 h-7 w-56" />
        <Skeleton className="mb-6 mt-2 h-4 w-72 max-w-full" />
        <CardsSkeleton count={3} />
      </main>
    </>
  );
}

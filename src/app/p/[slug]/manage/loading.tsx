import { Skeleton, TopBarSkeleton, CardsSkeleton } from "@/components/ui/skeleton";

export default function ManageLoading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="mt-2 h-4 w-80 max-w-full" />
        <Skeleton className="my-5 h-10 w-full max-w-xs rounded-full" />
        <CardsSkeleton count={4} />
      </main>
    </>
  );
}

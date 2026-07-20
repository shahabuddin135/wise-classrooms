import { Skeleton, TopBarSkeleton } from "@/components/ui/skeleton";

export default function AssignmentLoading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-8 w-2/3" />
        <Skeleton className="mt-2 h-4 w-40" />
        <Skeleton className="mt-6 h-32 w-full rounded-lg" />
        <Skeleton className="mt-8 h-6 w-28" />
        <Skeleton className="mt-3 h-40 w-full rounded-xl" />
      </main>
    </>
  );
}

import { Skeleton, TopBarSkeleton } from "@/components/ui/skeleton";

export default function MeLoading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto grid max-w-4xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="lg:col-span-2">
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </main>
    </>
  );
}

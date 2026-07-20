import { Skeleton, TopBarSkeleton, CardsSkeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <>
      <TopBarSkeleton />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Skeleton className="mb-6 h-7 w-64" />
        <CardsSkeleton count={4} />
      </main>
    </>
  );
}

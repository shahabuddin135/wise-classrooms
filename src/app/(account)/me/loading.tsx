import { Skeleton } from "@/components/ui/skeleton";

export default function ClassroomsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading classrooms">
      <Skeleton className="mb-2 h-7 w-40" />
      <Skeleton className="mb-6 h-4 w-56" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 w-full rounded-lg lg:col-span-2" />
        <Skeleton className="h-32 w-full rounded-lg" />
      </div>
    </div>
  );
}

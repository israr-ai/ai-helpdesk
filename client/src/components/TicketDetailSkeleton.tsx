import { Skeleton } from "@/components/ui/skeleton";

export function TicketDetailSkeleton() {
  return (
    <div className="mt-8">
      <Skeleton className="h-9 w-2/3" />
      <div className="mt-4 flex gap-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[3fr_1fr]">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-36 w-full self-start rounded-xl" />
      </div>
    </div>
  );
}

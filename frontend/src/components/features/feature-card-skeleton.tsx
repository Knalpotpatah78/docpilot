import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type FeatureCardSkeletonProps = {
  index?: number;
  className?: string;
};

export function FeatureCardSkeleton({
  index = 0,
  className,
}: FeatureCardSkeletonProps) {
  return (
    <Card
      aria-hidden
      className={cn(
        "surface-card-static gap-0 border-0 bg-transparent py-0 ring-0",
        index === 0 && "animate-fade-up",
        index === 1 && "animate-in-view-delay-1",
        index === 2 && "animate-in-view-delay-2",
        index >= 3 && "animate-in-view-delay-3",
        className,
      )}
    >
      <CardHeader className="gap-3 border-b border-white/[0.06] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Skeleton className="h-6 w-36 sm:h-7 sm:w-44" />
              <div className="flex gap-1.5">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-[88%]" />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3">
          <Skeleton className="mb-2.5 h-3.5 w-28" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[80%]" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 3 }).map((_, metaIndex) => (
            <div key={metaIndex}>
              <Skeleton className="mb-2 h-3.5 w-24" />
              <div className="flex flex-wrap gap-1.5">
                <Skeleton className="h-6 w-28 rounded-md" />
                <Skeleton className="h-6 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>

        <div>
          <Skeleton className="mb-2 h-3.5 w-36" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[70%]" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

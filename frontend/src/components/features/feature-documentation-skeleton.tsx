import { FeatureCardSkeleton } from "@/components/features/feature-card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type FeatureDocumentationSkeletonProps = {
  cardCount?: number;
  className?: string;
};

export function FeatureDocumentationSkeleton({
  cardCount = 4,
  className,
}: FeatureDocumentationSkeletonProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Generating feature documentation"
      className={cn("mt-7 sm:mt-9", className)}
      role="status"
    >
      <span className="sr-only">Generating feature documentation…</span>

      <div className="border-b border-white/[0.06] pb-7 sm:pb-9">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-3.5 h-8 w-64 max-w-full sm:h-9 sm:w-80" />
        <div className="mt-2.5 max-w-2xl space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-[85%]" />
        </div>
        <Skeleton className="mt-4 h-3 w-36" />
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:mt-9 sm:grid-cols-2 sm:gap-5">
        {Array.from({ length: cardCount }).map((_, index) => (
          <FeatureCardSkeleton index={index} key={index} />
        ))}
      </div>
    </div>
  );
}

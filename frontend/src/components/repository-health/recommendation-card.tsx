import { Lightbulb } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  Recommendation,
  RecommendationPriority,
} from "@/types/repository-health";

type RecommendationCardProps = {
  recommendation: Recommendation;
  index?: number;
  className?: string;
};

function getPriorityStyles(priority: RecommendationPriority): string {
  switch (priority) {
    case "High":
      return "border-rose-400/20 bg-rose-500/10 text-rose-200";
    case "Medium":
      return "border-amber-400/20 bg-amber-500/10 text-amber-200";
    case "Low":
      return "border-sky-400/20 bg-sky-500/10 text-sky-200";
  }
}

export function RecommendationCard({
  recommendation,
  index = 0,
  className,
}: RecommendationCardProps) {
  const { title, description, priority, category } = recommendation;

  return (
    <Card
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
          <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-violet-400/20 bg-violet-500/10">
            <Lightbulb className="size-4 text-violet-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <CardTitle className="text-display text-lg text-white sm:text-xl">
                {title}
              </CardTitle>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <Badge
                  className={getPriorityStyles(priority)}
                  variant="outline"
                >
                  {priority}
                </Badge>
                <Badge
                  className="border-white/[0.06] bg-white/[0.03] text-zinc-300"
                  variant="outline"
                >
                  {category}
                </Badge>
              </div>
            </div>
            <CardDescription className="mt-2 text-sm leading-6 text-zinc-400">
              {description}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
}

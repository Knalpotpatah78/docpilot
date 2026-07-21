import {
  Boxes,
  FileCode2,
  GitBranch,
  Layers,
  Lightbulb,
  Route,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Feature } from "@/types/features";
import { cn } from "@/lib/utils";

type FeatureCardProps = {
  feature: Feature;
  index?: number;
  className?: string;
};

function formatConfidence(score: number): string {
  const percent = Math.round(Math.min(1, Math.max(0, score)) * 100);
  return `${percent}%`;
}

function MetaList({
  icon: Icon,
  label,
  items,
}: {
  icon: typeof FileCode2;
  label: string;
  items: string[];
}) {
  if (items.length === 0) return null;

  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5 text-xs font-medium tracking-wide text-zinc-500 uppercase">
        <Icon className="size-3.5 shrink-0 text-violet-400/80" />
        {label}
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item}>
            <Badge
              className="h-auto max-w-full truncate border-white/[0.06] bg-white/[0.03] px-2 py-1 font-mono text-[11px] font-normal leading-snug text-zinc-300"
              variant="outline"
            >
              {item}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FeatureCard({ feature, index = 0, className }: FeatureCardProps) {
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
            <Layers className="size-4 text-violet-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <CardTitle className="text-display text-lg text-white sm:text-xl">
                {feature.name}
              </CardTitle>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <Badge
                  className="border-sky-400/20 bg-sky-500/10 text-sky-200"
                  variant="outline"
                >
                  {feature.framework}
                </Badge>
                <Badge
                  className="border-violet-400/20 bg-violet-500/10 text-violet-200"
                  variant="outline"
                >
                  <Sparkles className="size-3.5" />
                  {formatConfidence(feature.confidenceScore)}
                </Badge>
              </div>
            </div>
            <CardDescription className="mt-2 text-sm leading-6 text-zinc-400">
              {feature.description}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-violet-300/90">
            <Boxes className="size-3.5 shrink-0" />
            Business value
          </div>
          <p className="text-sm leading-6 text-zinc-300">
            {feature.businessValue.description}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <MetaList icon={FileCode2} items={feature.mainFiles} label="Main files" />
          <MetaList icon={GitBranch} items={feature.dependencies} label="Dependencies" />
          <MetaList icon={Route} items={feature.relatedRoutes} label="Routes" />
        </div>

        {feature.futureImprovements.length > 0 ? (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium tracking-wide text-zinc-500 uppercase">
              <Lightbulb className="size-3.5 shrink-0 text-amber-400/80" />
              Future improvements
            </div>
            <ul className="space-y-1.5">
              {feature.futureImprovements.map((item) => (
                <li
                  className="flex gap-2 text-sm leading-6 text-zinc-400"
                  key={item.description}
                >
                  <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-zinc-500" />
                  {item.description}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

"use client";

import { useId } from "react";
import { Sparkles, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type HealthScoreLabel = "Excellent" | "Good" | "Needs Improvement";

type HealthScoreCardProps = {
  score: number;
  description?: string;
  className?: string;
};

export function getHealthLabel(score: number): {
  label: HealthScoreLabel;
  badgeClassName: string;
} {
  if (score >= 85) {
    return {
      label: "Excellent",
      badgeClassName: "border-emerald-400/20 bg-emerald-500/10 text-emerald-200",
    };
  }
  if (score >= 70) {
    return {
      label: "Good",
      badgeClassName: "border-sky-400/20 bg-sky-500/10 text-sky-200",
    };
  }
  return {
    label: "Needs Improvement",
    badgeClassName: "border-rose-400/20 bg-rose-500/10 text-rose-200",
  };
}

export function HealthScoreCard({
  score,
  description = "Score reflects maintainability across structure, complexity, and naming consistency.",
  className,
}: HealthScoreCardProps) {
  const gradientId = useId();
  const clampedScore = Math.min(100, Math.max(0, score));
  const progress = clampedScore / 100;
  const radius = 46;
  const stroke = 10;
  const size = (radius + stroke) * 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const { label, badgeClassName } = getHealthLabel(clampedScore);

  return (
    <Card
      className={cn(
        "surface-card-static border-0 bg-transparent lg:col-span-1",
        className,
      )}
    >
      <CardHeader className="border-b border-white/[0.06] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-display text-lg text-white sm:text-xl">
            Health Score
          </CardTitle>
          <Sparkles className="size-5 text-violet-300" aria-hidden="true" />
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6">
        <div
          className="relative mx-auto grid place-items-center"
          role="progressbar"
          aria-valuenow={clampedScore}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Health score: ${clampedScore} out of 100, ${label}`}
        >
          <svg
            aria-hidden="true"
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="size-[180px] sm:size-[200px]"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgb(124 58 237)" />
                <stop offset="100%" stopColor="rgb(59 130 246)" />
              </linearGradient>
            </defs>

            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="rgb(255 255 255 / 0.08)"
              strokeWidth={stroke}
            />

            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </svg>

          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-display text-4xl font-semibold text-white">
                {clampedScore}
              </p>
              <p className="mt-1 text-xs font-medium tracking-wide text-zinc-500 uppercase">
                Out of 100
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-center sm:justify-start">
          <Badge className={badgeClassName} variant="outline">
            {label}
          </Badge>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-zinc-400 sm:justify-start">
          <Wrench className="size-4 shrink-0 text-violet-300" aria-hidden="true" />
          <span>{description}</span>
        </div>
      </CardContent>
    </Card>
  );
}

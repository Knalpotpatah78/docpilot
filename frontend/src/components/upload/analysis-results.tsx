"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { FeatureCard } from "@/components/features/feature-card";
import { FeatureDocumentationSkeleton } from "@/components/features/feature-documentation-skeleton";
import { MarkdownViewer } from "@/components/markdown/markdown-viewer";
import {
  HealthScoreCard,
  getHealthLabel,
} from "@/components/repository-health/health-score-card";
import { RecommendationCard } from "@/components/repository-health/recommendation-card";
import { AiProviderInfo } from "@/components/upload/ai-provider-info";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toRepositoryHealthViewModel } from "@/lib/analysis-mappers";
import { cn } from "@/lib/utils";
import {
  fetchRepositoryHealth,
  generateFeatureDocumentation,
} from "@/services/api";
import { getApiErrorMessage } from "@/services/axios";
import type { GenerateDocumentationResponse } from "@/types/api";
import type { Feature } from "@/types/features";
import type { RepositoryHealthResult } from "@/types/repository-health";

type ResultsTab = "readme" | "health" | "features" | "documents";

type AnalysisResultsProps = {
  uploadId: string;
  documentation: GenerateDocumentationResponse;
  onStartOver: () => void;
};

const tabs: Array<{ id: ResultsTab; label: string; icon: typeof FileText }> = [
  { id: "readme", label: "README", icon: FileText },
  { id: "health", label: "Repository Health", icon: ShieldCheck },
  { id: "features", label: "Features", icon: Layers },
  { id: "documents", label: "Documents", icon: FileText },
];

export function AnalysisResults({
  uploadId,
  documentation,
  onStartOver,
}: AnalysisResultsProps) {
  const [activeTab, setActiveTab] = useState<ResultsTab>("readme");
  const [health, setHealth] = useState<RepositoryHealthResult | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [isHealthLoading, setIsHealthLoading] = useState(true);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [featuresError, setFeaturesError] = useState<string | null>(null);
  const [isFeaturesLoading, setIsFeaturesLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadFollowUps() {
      await new Promise((resolve) => window.setTimeout(resolve, 75));
      if (cancelled) return;

      setIsHealthLoading(true);
      setIsFeaturesLoading(true);
      setHealthError(null);
      setFeaturesError(null);

      const [healthResult, featuresResult] = await Promise.allSettled([
        fetchRepositoryHealth(uploadId, {
          signal: controller.signal,
          skipErrorToast: true,
        }),
        generateFeatureDocumentation(
          { projectId: uploadId },
          { signal: controller.signal, skipErrorToast: true },
        ),
      ]);

      if (cancelled) return;

      if (healthResult.status === "fulfilled") {
        setHealth(healthResult.value);
      } else if (!controller.signal.aborted) {
        const message = getApiErrorMessage(healthResult.reason);
        setHealthError(message);
        toast.error("Repository health failed", { description: message });
      }

      if (featuresResult.status === "fulfilled") {
        setFeatures(featuresResult.value.features);
        if (featuresResult.value.ai?.messages.length) {
          for (const message of featuresResult.value.ai.messages) {
            toast.warning("Feature docs provider switched", {
              description: message,
            });
          }
        }
      } else if (!controller.signal.aborted) {
        const message = getApiErrorMessage(featuresResult.reason);
        setFeaturesError(message);
        toast.error("Feature documentation failed", { description: message });
      }

      setIsHealthLoading(false);
      setIsFeaturesLoading(false);
    }

    void loadFollowUps();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [uploadId]);

  const healthView = useMemo(
    () => (health ? toRepositoryHealthViewModel(health) : null),
    [health],
  );

  const healthLabel = healthView
    ? getHealthLabel(healthView.score)
    : null;

  return (
    <main className="relative flex-1 overflow-x-hidden overflow-y-auto px-4 py-8 sm:px-6 sm:py-10 lg:px-12">
      <div className="ambient-glow pointer-events-none absolute inset-0" />
      <section className="relative mx-auto w-full max-w-5xl">
        <div className="animate-fade-up flex flex-col gap-5 border-b border-white/[0.06] pb-7 sm:gap-6 sm:pb-9 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-300">
              <Sparkles className="size-4 shrink-0" />
              Analysis complete
            </div>
            <h1 className="text-display mt-3.5 text-2xl text-white sm:text-3xl md:text-4xl">
              Project insights
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-6 text-zinc-400">
              {documentation.summary?.trim() ||
                "README, repository health, and feature documentation from your latest analysis."}
            </p>
          </div>
          <Button
            className="w-full shrink-0 rounded-xl bg-white text-zinc-950 shadow-sm transition-all duration-300 hover:bg-zinc-100 hover:shadow-md sm:w-auto"
            onClick={onStartOver}
            type="button"
          >
            Analyze another project
          </Button>
        </div>

        {documentation.ai ? (
          <div className="mt-7 sm:mt-9">
            <AiProviderInfo metadata={documentation.ai} />
          </div>
        ) : null}

        <div
          className="mt-7 flex flex-wrap gap-2 border-b border-white/[0.06] pb-1 sm:mt-9"
          role="tablist"
          aria-label="Analysis results"
        >
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                aria-selected={active}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-violet-500/12 text-violet-200 shadow-[inset_0_0_0_1px_rgb(167_139_250/0.14)]"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
                )}
                key={id}
                onClick={() => setActiveTab(id)}
                role="tab"
                type="button"
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-7 sm:mt-9" role="tabpanel">
          {activeTab === "readme" ? (
            <MarkdownViewer
              content={documentation.readme || documentation.markdown}
              filename="README.md"
            />
          ) : null}

          {activeTab === "documents" ? (
            <MarkdownViewer
              content={documentation.markdown}
              filename="project-documentation.md"
            />
          ) : null}

          {activeTab === "health" ? (
            <div>
              {isHealthLoading ? (
                <div className="surface-card-static animate-pulse p-8 text-sm text-zinc-400">
                  Analyzing repository health…
                </div>
              ) : healthError ? (
                <div className="surface-card-static p-6 text-sm text-rose-300">
                  {healthError}
                </div>
              ) : healthView ? (
                <>
                  <div className="mb-5 flex flex-wrap items-center gap-2">
                    <Badge
                      className="border-white/[0.06] bg-white/[0.03] text-zinc-200"
                      variant="outline"
                    >
                      <ShieldCheck className="size-3.5" />
                      Grade {healthView.grade}
                    </Badge>
                    {healthLabel ? (
                      <Badge
                        className={healthLabel.badgeClassName}
                        variant="outline"
                      >
                        {healthLabel.label}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
                    <HealthScoreCard score={healthView.score} />

                    <Card className="surface-card-static border-0 bg-transparent">
                      <CardHeader className="border-b border-white/[0.06] p-5 sm:p-6">
                        <CardTitle className="text-display text-lg text-white sm:text-xl">
                          Strengths
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5 sm:p-6">
                        {healthView.strengths.length === 0 ? (
                          <p className="text-sm text-zinc-500">
                            No strengths detected yet.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {healthView.strengths.map((item) => (
                              <li
                                className="flex gap-3 text-sm leading-6 text-zinc-300"
                                key={item}
                              >
                                <span
                                  aria-hidden="true"
                                  className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald-400/60"
                                />
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="surface-card-static border-0 bg-transparent">
                      <CardHeader className="border-b border-white/[0.06] p-5 sm:p-6">
                        <div className="flex items-center justify-between gap-3">
                          <CardTitle className="text-display text-lg text-white sm:text-xl">
                            Weaknesses
                          </CardTitle>
                          <AlertTriangle
                            aria-hidden="true"
                            className="size-5 text-rose-300"
                          />
                        </div>
                      </CardHeader>
                      <CardContent className="p-5 sm:p-6">
                        {healthView.weaknesses.length === 0 ? (
                          <p className="text-sm text-zinc-500">
                            No weaknesses detected.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {healthView.weaknesses.map((item) => (
                              <li
                                className="flex gap-3 text-sm leading-6 text-zinc-300"
                                key={item}
                              >
                                <span
                                  aria-hidden="true"
                                  className="mt-2 size-1.5 shrink-0 rounded-full bg-rose-400/60"
                                />
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </CardContent>
                    </Card>

                    <div className="lg:col-span-3">
                      <div className="mb-4 flex items-center gap-3">
                        <Wrench
                          aria-hidden="true"
                          className="size-5 text-violet-300"
                        />
                        <h2 className="text-display text-lg text-white sm:text-xl">
                          Recommendations
                        </h2>
                      </div>
                      {healthView.recommendations.length === 0 ? (
                        <p className="text-sm text-zinc-500">
                          Repository looks healthy — no urgent recommendations.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {healthView.recommendations.map(
                            (recommendation, index) => (
                              <RecommendationCard
                                index={index}
                                key={recommendation.title}
                                recommendation={recommendation}
                              />
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          {activeTab === "features" ? (
            <div>
              {isFeaturesLoading ? (
                <FeatureDocumentationSkeleton />
              ) : featuresError ? (
                <div className="surface-card-static p-6 text-sm text-rose-300">
                  {featuresError}
                </div>
              ) : features.length === 0 ? (
                <div className="surface-card-static flex flex-col items-center px-5 py-14 text-center">
                  <p className="text-base font-medium text-zinc-300 sm:text-lg">
                    No features detected.
                  </p>
                </div>
              ) : (
                <>
                  <p className="mb-5 text-xs font-medium text-zinc-500">
                    {features.length} feature
                    {features.length === 1 ? "" : "s"} detected from analysis
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                    {features.map((feature, index) => (
                      <FeatureCard
                        feature={feature}
                        index={index}
                        key={feature.name}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { generateDocumentation } from "@/services/api";
import { getApiErrorMessage } from "@/services/axios";
import type { GenerateDocumentationResponse } from "@/types/api";

const analysisSteps = [
  "Reading repository",
  "Detecting framework",
  "Scanning source code",
  "Analyzing with AI",
  "Generating documentation",
];

type AnalysisLoadingProps = {
  uploadId: string;
  onComplete: (result: GenerateDocumentationResponse) => void;
  onError: () => void;
};

export function AnalysisLoading({
  uploadId,
  onComplete,
  onError,
}: AnalysisLoadingProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [analysisResult, setAnalysisResult] =
    useState<GenerateDocumentationResponse | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const hasNotifiedCompletion = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onErrorRef.current = onError;
  }, [onComplete, onError]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function runAnalysis() {
      // Survive React Strict Mode's immediate mount/unmount/remount cycle so we
      // do not abort a fresh analyze request before it starts.
      await new Promise((resolve) => window.setTimeout(resolve, 75));
      if (cancelled) return;

      try {
        const result = await generateDocumentation(
          { projectId: uploadId },
          { signal: controller.signal, skipErrorToast: true },
        );
        if (cancelled) return;
        setAnalysisResult(result);

        if (result.ai?.messages.length) {
          for (const message of result.ai.messages) {
            toast.warning("AI provider switched", { description: message });
          }
        }
      } catch (error) {
        if (controller.signal.aborted || cancelled) return;

        setHasFailed(true);
        toast.error("Analysis failed", {
          description: getApiErrorMessage(error),
        });
        onErrorRef.current();
      }
    }

    void runAnalysis();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [uploadId]);

  useEffect(() => {
    if (hasFailed) return;

    // Keep advancing UI steps while waiting, but hold on the last step until the API finishes.
    if (activeStep >= analysisSteps.length - 1 && !analysisResult) {
      return;
    }

    if (activeStep >= analysisSteps.length) {
      if (!analysisResult) return;

      if (!hasNotifiedCompletion.current) {
        hasNotifiedCompletion.current = true;
        toast.success("Analysis completed", {
          description: "Your codebase has been indexed and documented.",
        });
      }

      const completionTimer = window.setTimeout(() => {
        onCompleteRef.current(analysisResult);
      }, 900);

      return () => window.clearTimeout(completionTimer);
    }

    const timer = window.setTimeout(() => {
      setActiveStep((currentStep) => currentStep + 1);
    }, analysisResult ? 400 : 1100);

    return () => window.clearTimeout(timer);
  }, [activeStep, analysisResult, hasFailed]);

  useEffect(() => {
    if (!analysisResult || hasFailed) return;
    if (activeStep >= analysisSteps.length - 1) {
      setActiveStep(analysisSteps.length);
    }
  }, [analysisResult, activeStep, hasFailed]);

  const isComplete = activeStep === analysisSteps.length && Boolean(analysisResult);

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-x-hidden px-4 py-10 sm:py-14">
      <div className="ambient-glow pointer-events-none absolute inset-0" />
      <section className="surface-card-static animate-scale-in relative w-full max-w-lg p-6 sm:p-9">
        <div className="flex items-center gap-3.5">
          <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-500/12 text-violet-300 shadow-[0_8px_24px_rgb(91_33_182/0.2)] sm:size-12">
            <Sparkles className="size-5 animate-[soft-pulse_2s_ease-in-out_infinite]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-zinc-100">DocPilot AI</p>
            <p className="mt-0.5 text-xs text-zinc-500">Building your project map</p>
          </div>
        </div>

        <div className="mt-7 sm:mt-9">
          <h1 className="text-display text-xl text-white sm:text-2xl">
            {isComplete ? "Documentation is ready" : "Analyzing your project"}
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-zinc-400">
            {isComplete
              ? "Your codebase has been indexed and documented."
              : "DocPilot is learning how your codebase works."}
          </p>
        </div>

        <ol className="mt-7 space-y-1.5 sm:mt-9" aria-label="Analysis progress">
          {analysisSteps.map((step, index) => {
            const completed = index < activeStep;
            const active = index === activeStep && !isComplete;

            return (
              <li
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-all duration-500 ease-out sm:gap-3.5 sm:px-3.5 sm:py-3.5 ${
                  active
                    ? "bg-violet-500/10 text-zinc-100 shadow-[inset_0_0_0_1px_rgb(167_139_250/0.12)]"
                    : completed
                      ? "text-zinc-400"
                      : "text-zinc-600"
                }`}
                key={step}
                style={{
                  transitionDelay: active || completed ? `${index * 40}ms` : "0ms",
                }}
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full border transition-all duration-300 ${
                    completed
                      ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                      : active
                        ? "border-violet-400/50 bg-violet-400/15 text-violet-300"
                        : "border-white/10 text-zinc-700"
                  }`}
                >
                  {completed ? (
                    <Check className="size-3" />
                  ) : active ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <span className="size-1 rounded-full bg-current" />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium tracking-tight">{step}</span>
                {completed && (
                  <span className="ml-auto hidden shrink-0 text-xs font-medium text-emerald-400/90 sm:inline">
                    Complete
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-7 h-1.5 overflow-hidden rounded-full bg-white/[0.06] sm:mt-9">
          <div
            className="relative h-full rounded-full bg-gradient-to-r from-violet-600 via-violet-400 to-indigo-300 transition-all duration-700 ease-out"
            style={{
              width: `${(Math.min(activeStep, analysisSteps.length) / analysisSteps.length) * 100}%`,
            }}
          >
            <div className="animate-shimmer absolute inset-0 rounded-full" />
          </div>
        </div>
      </section>
    </main>
  );
}

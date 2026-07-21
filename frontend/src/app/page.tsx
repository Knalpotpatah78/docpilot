"use client";

import { useState } from "react";
import { Check, Sparkles } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AnalysisLoading } from "@/components/upload/analysis-loading";
import { AnalysisResults } from "@/components/upload/analysis-results";
import { ProjectUpload } from "@/components/upload/project-upload";
import type { GenerateDocumentationResponse } from "@/types/api";

export default function Home() {
  const [view, setView] = useState<"landing" | "analysis" | "results">("landing");
  const [navOpen, setNavOpen] = useState(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [documentation, setDocumentation] =
    useState<GenerateDocumentationResponse | null>(null);

  function resetToLanding() {
    setView("landing");
    setUploadId(null);
    setDocumentation(null);
  }

  return (
    <div className="flex min-h-dvh overflow-x-hidden bg-surface text-zinc-100">
      <AppSidebar onOpenChange={setNavOpen} open={navOpen} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onMenuClick={() => setNavOpen(true)} />
        {view === "analysis" && uploadId ? (
          <AnalysisLoading
            onComplete={(result) => {
              setDocumentation(result);
              setView("results");
            }}
            onError={resetToLanding}
            uploadId={uploadId}
          />
        ) : view === "results" && documentation && uploadId ? (
          <AnalysisResults
            documentation={documentation}
            onStartOver={resetToLanding}
            uploadId={uploadId}
          />
        ) : (
          <main className="relative flex flex-1 justify-center overflow-y-auto px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
            <div className="ambient-glow pointer-events-none absolute inset-0" />
            <section className="relative flex w-full max-w-2xl flex-col items-center">
              <div className="animate-scale-in grid size-12 place-items-center rounded-2xl border border-violet-400/20 bg-violet-500/10 shadow-[var(--shadow-glow)] sm:size-14">
                <Sparkles className="size-5 text-violet-300 sm:size-6" />
              </div>
              <p className="animate-in-view-delay-1 text-eyebrow mt-5 text-violet-300/90 sm:mt-6">
                DocPilot AI
              </p>
              <h1 className="animate-in-view-delay-2 text-display mt-4 text-center text-[2rem] leading-[1.15] text-white sm:mt-5 sm:text-4xl md:text-5xl md:leading-[1.1]">
                Understand any codebase,
                <br className="hidden sm:block" /> instantly.
              </h1>
              <p className="animate-in-view-delay-3 mt-5 max-w-lg text-center text-[0.9375rem] leading-7 text-zinc-400 sm:mt-6 sm:text-base sm:leading-7">
                Upload your project or connect a repository. DocPilot maps your code, explains
                architecture, and turns complexity into clarity.
              </p>

              <div className="animate-in-view-delay-4 w-full">
                <ProjectUpload
                  onAnalysisStart={(nextUploadId) => {
                    setDocumentation(null);
                    setUploadId(nextUploadId);
                    setView("analysis");
                  }}
                />
              </div>

              <div className="animate-in-view-delay-4 mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2.5 text-xs text-zinc-500">
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-emerald-400" /> Private by default
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-emerald-400" /> ZIP or GitHub URL
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-emerald-400" /> AI-generated docs
                </span>
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}

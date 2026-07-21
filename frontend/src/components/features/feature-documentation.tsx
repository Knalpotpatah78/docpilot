"use client";

import { useCallback, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { toast } from "sonner";

import { FeatureCard } from "@/components/features/feature-card";
import { FeatureDocumentationSkeleton } from "@/components/features/feature-documentation-skeleton";
import { Button } from "@/components/ui/button";
import { featureDocumentationToMarkdown } from "@/lib/feature-documentation-to-markdown";
import type { Feature } from "@/types/features";
import { cn } from "@/lib/utils";

const FEATURES_MARKDOWN_FILENAME = "FEATURES.md";

type FeatureDocumentationProps = {
  title: string;
  description: string;
  features: Feature[];
  /** When true, shows a skeleton while feature documentation is being generated. */
  isLoading?: boolean;
  className?: string;
};

export function FeatureDocumentation({
  title,
  description,
  features,
  isLoading = false,
  className,
}: FeatureDocumentationProps) {
  const [copied, setCopied] = useState(false);

  const buildMarkdown = useCallback(
    () =>
      featureDocumentationToMarkdown({
        title,
        description,
        features,
      }),
    [title, description, features],
  );

  const handleCopyMarkdown = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdown());
      setCopied(true);
      toast.success("Markdown copied to clipboard");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy markdown");
    }
  }, [buildMarkdown]);

  const handleDownloadMarkdown = useCallback(() => {
    const markdown = buildMarkdown();
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = FEATURES_MARKDOWN_FILENAME;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("FEATURES.md downloaded");
  }, [buildMarkdown]);

  return (
    <main
      className={cn(
        "relative flex-1 overflow-x-hidden overflow-y-auto px-4 py-8 sm:px-6 sm:py-10 lg:px-12",
        className,
      )}
    >
      <div className="ambient-glow pointer-events-none absolute inset-0" />
      <section className="relative mx-auto w-full max-w-5xl">
        {isLoading ? (
          <FeatureDocumentationSkeleton />
        ) : (
          <>
            <header className="animate-fade-up border-b border-white/[0.06] pb-7 sm:pb-9">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-eyebrow text-violet-300/90">Detected features</p>
                  <h1 className="text-display mt-3.5 text-2xl text-white sm:text-3xl md:text-4xl">
                    {title}
                  </h1>
                  <p className="mt-2.5 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-[0.9375rem] sm:leading-7">
                    {description}
                  </p>
                  <p className="mt-4 text-xs font-medium text-zinc-500">
                    {features.length} feature{features.length === 1 ? "" : "s"} detected
                  </p>
                </div>

                <div className="flex w-full shrink-0 flex-col gap-2 sm:mt-8 sm:w-auto sm:flex-row sm:justify-end">
                  <Button
                    className="w-full rounded-lg border-white/10 bg-white/[0.04] text-zinc-200 transition-all duration-200 hover:bg-white/10 sm:w-auto"
                    disabled={features.length === 0}
                    onClick={handleCopyMarkdown}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {copied ? <Check className="text-emerald-400" /> : <Copy />}
                    {copied ? "Copied" : "Copy Markdown"}
                  </Button>
                  <Button
                    className="w-full rounded-lg bg-violet-500 text-white shadow-[0_6px_16px_rgb(91_33_182/0.3)] transition-all duration-200 hover:bg-violet-400 hover:shadow-[0_8px_20px_rgb(91_33_182/0.4)] sm:w-auto"
                    disabled={features.length === 0}
                    onClick={handleDownloadMarkdown}
                    size="sm"
                    type="button"
                  >
                    <Download />
                    Download Markdown
                  </Button>
                </div>
              </div>
            </header>

            {features.length === 0 ? (
              <div className="surface-card-static mt-7 flex flex-col items-center px-5 py-14 text-center sm:mt-9 sm:py-16">
                <svg
                  aria-hidden="true"
                  className="size-36 sm:size-44"
                  fill="none"
                  viewBox="0 0 176 176"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <circle
                    cx="88"
                    cy="88"
                    r="72"
                    className="fill-violet-500/[0.06] stroke-violet-400/20"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r="52"
                    className="stroke-white/[0.06]"
                    strokeDasharray="4 6"
                    strokeWidth="1.25"
                  />
                  <rect
                    x="52"
                    y="58"
                    width="72"
                    height="60"
                    rx="12"
                    className="fill-white/[0.03] stroke-white/[0.1]"
                    strokeWidth="1.5"
                  />
                  <rect
                    x="64"
                    y="72"
                    width="48"
                    height="8"
                    rx="4"
                    className="fill-violet-400/35"
                  />
                  <rect
                    x="64"
                    y="88"
                    width="32"
                    height="6"
                    rx="3"
                    className="fill-zinc-500/50"
                  />
                  <rect
                    x="64"
                    y="100"
                    width="40"
                    height="6"
                    rx="3"
                    className="fill-zinc-500/35"
                  />
                  <circle
                    cx="118"
                    cy="118"
                    r="22"
                    className="fill-[#0c0c0f] stroke-violet-400/40"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx="118"
                    cy="118"
                    r="14"
                    className="stroke-violet-300/70"
                    strokeWidth="2"
                  />
                  <path
                    d="M128 128l10 10"
                    className="stroke-violet-300/70"
                    strokeLinecap="round"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M112 118h12M118 112v12"
                    className="stroke-zinc-500"
                    strokeLinecap="round"
                    strokeWidth="1.5"
                  />
                </svg>
                <p className="mt-5 text-base font-medium text-zinc-300 sm:text-lg">
                  No features detected.
                </p>
              </div>
            ) : (
              <div className="mt-7 grid grid-cols-1 gap-4 sm:mt-9 sm:grid-cols-2 sm:gap-5">
                {features.map((feature, index) => (
                  <FeatureCard feature={feature} index={index} key={feature.name} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

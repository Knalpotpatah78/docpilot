import { Sparkles } from "lucide-react";

import { AiProviderInfo } from "@/components/upload/ai-provider-info";
import { MarkdownViewer } from "@/components/markdown/markdown-viewer";
import { Button } from "@/components/ui/button";
import type { AiGenerationMetadata } from "@/types/ai";

type DocumentationResultProps = {
  markdown: string;
  summary?: string;
  ai?: AiGenerationMetadata;
  onStartOver: () => void;
};

export function DocumentationResult({
  markdown,
  summary,
  ai,
  onStartOver,
}: DocumentationResultProps) {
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
              Project documentation
            </h1>
            <p className="mt-2.5 max-w-md text-sm leading-6 text-zinc-400">
              {summary?.trim() ||
                "A generated overview of your codebase and its key systems."}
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

        {ai ? (
          <div className="mt-7 sm:mt-9">
            <AiProviderInfo metadata={ai} />
          </div>
        ) : null}

        <div className="animate-in-view-delay-2 mt-7 sm:mt-9">
          <MarkdownViewer content={markdown} filename="project-documentation.md" />
        </div>
      </section>
    </main>
  );
}

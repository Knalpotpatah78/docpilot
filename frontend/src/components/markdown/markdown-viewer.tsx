"use client";

import { useCallback, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import "highlight.js/styles/github-dark.min.css";

type MarkdownViewerProps = {
  content: string;
  filename?: string;
  className?: string;
};

export function MarkdownViewer({
  content,
  filename = "documentation.md",
  className,
}: MarkdownViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      toast.success("Markdown copied to clipboard");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy markdown");
    }
  }, [content]);

  const handleDownload = useCallback(() => {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename.endsWith(".md") ? filename : `${filename}.md`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Markdown downloaded");
  }, [content, filename]);

  return (
    <article
      className={cn(
        "surface-card-static overflow-hidden",
        className,
      )}
    >
      <header className="flex flex-col gap-3.5 border-b border-white/[0.06] bg-black/25 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-4">
        <div className="min-w-0">
          <p className="text-eyebrow text-[10px] text-violet-300/90">Markdown</p>
          <p className="mt-1 truncate text-sm font-medium tracking-tight text-zinc-400">
            {filename}
          </p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto sm:justify-end">
          <Button
            className="min-w-0 flex-1 rounded-lg border-white/10 bg-white/[0.04] text-zinc-200 transition-all duration-200 hover:bg-white/10 sm:flex-none"
            onClick={handleCopy}
            size="sm"
            type="button"
            variant="outline"
          >
            {copied ? <Check className="text-emerald-400" /> : <Copy />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            className="min-w-0 flex-1 rounded-lg bg-violet-500 text-white shadow-[0_6px_16px_rgb(91_33_182/0.3)] transition-all duration-200 hover:bg-violet-400 hover:shadow-[0_8px_20px_rgb(91_33_182/0.4)] sm:flex-none"
            onClick={handleDownload}
            size="sm"
            type="button"
          >
            <Download />
            Download
          </Button>
        </div>
      </header>

      <div className="markdown-viewer max-h-[min(65dvh,900px)] overflow-x-auto overflow-y-auto px-4 py-6 sm:max-h-[min(70vh,900px)] sm:px-9 sm:py-9">
        <ReactMarkdown
          components={{
            a: ({ href, children }) => (
              <a
                className="break-words font-medium text-violet-300 underline-offset-4 transition-colors hover:text-violet-200 hover:underline"
                href={href}
                rel="noreferrer"
                target="_blank"
              >
                {children}
              </a>
            ),
            blockquote: ({ children }) => (
              <blockquote className="border-l-2 border-violet-400/45 pl-3.5 text-zinc-400 italic sm:pl-4">
                {children}
              </blockquote>
            ),
            code: ({ children, className: codeClassName }) => {
              const isBlock = Boolean(codeClassName);

              if (isBlock) {
                return <code className={cn("font-mono text-[0.85em]", codeClassName)}>{children}</code>;
              }

              return (
                <code className="break-all rounded-md bg-white/8 px-1.5 py-0.5 font-mono text-[0.85em] text-violet-200">
                  {children}
                </code>
              );
            },
            h1: ({ children }) => (
              <h1 className="text-display text-xl break-words text-white sm:text-2xl md:text-3xl">
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className="mt-9 border-b border-white/[0.06] pb-2.5 text-lg font-semibold tracking-tight break-words text-zinc-100 first:mt-0 sm:mt-11 sm:text-xl md:text-2xl">
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className="mt-7 text-base font-semibold tracking-tight break-words text-zinc-100 sm:mt-9 sm:text-lg">
                {children}
              </h3>
            ),
            hr: () => <hr className="my-7 border-white/[0.06] sm:my-9" />,
            li: ({ children }) => <li className="leading-7 break-words text-zinc-300">{children}</li>,
            ol: ({ children }) => (
              <ol className="my-4 list-decimal space-y-2.5 pl-5 text-zinc-300 sm:pl-6">{children}</ol>
            ),
            p: ({ children }) => (
              <p className="my-4 leading-7 break-words text-zinc-400">{children}</p>
            ),
            pre: ({ children }) => (
              <pre className="my-5 max-w-full overflow-x-auto rounded-xl border border-white/[0.06] bg-black/45 p-3.5 text-xs leading-6 shadow-inner sm:p-4 sm:text-sm">
                {children}
              </pre>
            ),
            table: ({ children }) => (
              <div className="-mx-3 my-6 overflow-x-auto rounded-xl border border-white/[0.06] sm:mx-0">
                <table className="w-full min-w-[20rem] border-collapse text-left text-xs sm:min-w-[28rem] sm:text-sm">
                  {children}
                </table>
              </div>
            ),
            tbody: ({ children }) => <tbody className="divide-y divide-white/[0.06]">{children}</tbody>,
            td: ({ children }) => (
              <td className="whitespace-nowrap px-2.5 py-2.5 text-zinc-300 sm:px-4 sm:py-3">
                {children}
              </td>
            ),
            th: ({ children }) => (
              <th className="whitespace-nowrap bg-white/[0.04] px-2.5 py-2.5 font-semibold tracking-tight text-zinc-200 sm:px-4 sm:py-3">
                {children}
              </th>
            ),
            thead: ({ children }) => <thead className="border-b border-white/[0.06]">{children}</thead>,
            tr: ({ children }) => <tr className="even:bg-white/[0.015]">{children}</tr>,
            ul: ({ children }) => (
              <ul className="my-4 list-disc space-y-2.5 pl-5 text-zinc-300 sm:pl-6">{children}</ul>
            ),
          }}
          rehypePlugins={[rehypeHighlight]}
          remarkPlugins={[remarkGfm]}
        >
          {content}
        </ReactMarkdown>
      </div>
    </article>
  );
}

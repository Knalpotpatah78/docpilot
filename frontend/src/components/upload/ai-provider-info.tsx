import { AlertCircle, Bot, Clock, Coins, Sparkles } from "lucide-react";

import type { AiGenerationMetadata } from "@/types/ai";
import {
  formatGenerationTime,
  formatProviderName,
  formatTokenCount,
  resolveActiveProvider,
  resolveProviderStatus,
} from "@/types/ai";

type AiProviderInfoProps = {
  metadata: AiGenerationMetadata;
};

export function AiProviderInfo({ metadata }: AiProviderInfoProps) {
  const configuredProvider = formatProviderName(metadata.provider);
  const activeProvider = formatProviderName(resolveActiveProvider(metadata));
  const status = resolveProviderStatus(metadata);

  return (
    <div className="surface-card-static animate-in-view-delay-1 rounded-2xl border border-white/[0.06] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-violet-300">
        <Bot className="size-4 shrink-0" />
        AI generation details
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl bg-white/[0.03] px-3.5 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Current AI Provider
          </dt>
          <dd className="mt-1 text-sm font-semibold text-zinc-100">
            {configuredProvider}
          </dd>
        </div>

        <div className="rounded-xl bg-white/[0.03] px-3.5 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Fallback Provider
          </dt>
          <dd className="mt-1 text-sm font-semibold text-zinc-100">
            {metadata.status === "fallback" ? activeProvider : "—"}
          </dd>
        </div>

        <div className="rounded-xl bg-white/[0.03] px-3.5 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Provider Status
          </dt>
          <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
            <Sparkles
              className={`size-3.5 shrink-0 ${
                status.tone === "fallback" ? "text-amber-300" : "text-emerald-300"
              }`}
            />
            <span
              className={
                status.tone === "fallback" ? "text-amber-200" : "text-emerald-200"
              }
            >
              {status.label}
            </span>
          </dd>
        </div>

        <div className="rounded-xl bg-white/[0.03] px-3.5 py-3">
          <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-zinc-500">
            <Clock className="size-3.5" />
            Generation Time
          </dt>
          <dd className="mt-1 text-sm font-semibold text-zinc-100">
            {formatGenerationTime(metadata.generationTimeMs)}
          </dd>
        </div>

        <div className="rounded-xl bg-white/[0.03] px-3.5 py-3 sm:col-span-2 lg:col-span-2">
          <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-zinc-500">
            <Coins className="size-3.5" />
            Tokens
          </dt>
          <dd className="mt-1 text-sm font-semibold text-zinc-100">
            {metadata.totalTokens !== undefined ? (
              <span>
                {formatTokenCount(metadata.totalTokens)} total
                {metadata.promptTokens !== undefined ||
                metadata.completionTokens !== undefined ? (
                  <span className="ml-2 text-xs font-normal text-zinc-500">
                    ({formatTokenCount(metadata.promptTokens)} prompt /{" "}
                    {formatTokenCount(metadata.completionTokens)} completion)
                  </span>
                ) : null}
              </span>
            ) : (
              "Not reported by provider"
            )}
          </dd>
        </div>
      </dl>

      {metadata.messages.length > 0 ? (
        <div className="mt-4 space-y-2">
          {metadata.messages.map((message) => (
            <div
              className="flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3.5 py-3 text-sm text-amber-100"
              key={message}
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-300" />
              <p>{message}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

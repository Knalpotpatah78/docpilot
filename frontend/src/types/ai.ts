export type AiProviderName = "openai" | "openrouter" | "gemini" | "ollama";

export type AiProviderAttempt = {
  provider: AiProviderName;
  success: boolean;
  error?: string;
  durationMs: number;
};

/** AI generation metadata returned by the backend. */
export type AiGenerationMetadata = {
  provider: AiProviderName;
  fallbackProvider?: AiProviderName;
  status: "success" | "fallback";
  generationTimeMs: number;
  totalTokens?: number;
  promptTokens?: number;
  completionTokens?: number;
  messages: string[];
  attempts: AiProviderAttempt[];
};

export const AI_PROVIDER_LABELS: Record<AiProviderName, string> = {
  openai: "OpenAI",
  openrouter: "OpenRouter",
  gemini: "Gemini",
  ollama: "Ollama",
};

export const formatProviderName = (provider: AiProviderName): string =>
  AI_PROVIDER_LABELS[provider] ?? provider;

export const formatGenerationTime = (ms: number): string => {
  if (ms < 1000) {
    return `${ms}ms`;
  }

  const seconds = ms / 1000;
  return seconds < 60 ? `${seconds.toFixed(1)}s` : `${(seconds / 60).toFixed(1)}m`;
};

export const formatTokenCount = (tokens?: number): string =>
  tokens !== undefined ? tokens.toLocaleString() : "—";

export const resolveActiveProvider = (metadata: AiGenerationMetadata): AiProviderName =>
  metadata.fallbackProvider ?? metadata.provider;

export const resolveProviderStatus = (
  metadata: AiGenerationMetadata,
): { label: string; tone: "success" | "fallback" | "neutral" } => {
  if (metadata.status === "fallback") {
    return { label: "Fallback used", tone: "fallback" };
  }

  return { label: "Success", tone: "success" };
};

import { AppError } from '../shared/errors/AppError.js';
import type { AIProviderName } from './types.js';

/** Error thrown when an AI provider request fails. */
export class ProviderError extends Error {
  readonly provider: AIProviderName;
  readonly statusCode?: number;
  readonly retriable: boolean;

  constructor(
    provider: AIProviderName,
    message: string,
    options?: { statusCode?: number; retriable?: boolean; cause?: unknown }
  ) {
    super(message, { cause: options?.cause });
    this.name = 'ProviderError';
    this.provider = provider;
    this.statusCode = options?.statusCode;
    this.retriable =
      options?.retriable ??
      ((options?.statusCode !== undefined &&
        RETRIABLE_STATUS_CODES.has(options.statusCode)) ||
        isRetriableMessage(message));
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

const RETRIABLE_STATUS_CODES = new Set([
  401, 402, 403, 408, 429, 500, 502, 503, 504,
]);

const RETRIABLE_PATTERNS = [
  /429/,
  /402/,
  /401/,
  /403/,
  /quota/i,
  /rate.?limit/i,
  /insufficient\s+credits/i,
  /billing/i,
  /payment/i,
  /invalid\s+api\s+key/i,
  /authentication/i,
  /unauthorized/i,
  /timeout/i,
  /timed?\s*out/i,
  /connection\s+refused/i,
  /econnrefused/i,
  /enotfound/i,
  /network/i,
  /unavailable/i,
  /overloaded/i,
  /too\s+many\s+requests/i,
  /service\s+unavailable/i,
  /bad\s+gateway/i,
  /gateway\s+timeout/i,
  /empty\s+response/i,
  /could\s+not\s+be\s+validated/i,
  /invalid\s+json/i,
];

/** AppError status codes that must not trigger provider fallback. */
const NON_FALLBACK_APP_STATUSES = new Set([400, 404, 422]);

/** Returns true when an error message indicates a transient provider failure. */
export const isRetriableMessage = (message: string): boolean =>
  RETRIABLE_PATTERNS.some((pattern) => pattern.test(message));

/**
 * Determines whether an error should trigger fallback to the next provider.
 * Provider/API failures generally continue through the full fallback chain.
 */
export const isRetriableError = (error: unknown): boolean => {
  if (error instanceof ProviderError) {
    return error.retriable;
  }

  if (error instanceof AppError) {
    if (NON_FALLBACK_APP_STATUSES.has(error.statusCode)) {
      return false;
    }
    if (RETRIABLE_STATUS_CODES.has(error.statusCode)) {
      return true;
    }
    return isRetriableMessage(error.message);
  }

  if (error instanceof Error) {
    const status =
      typeof (error as Error & { status?: number }).status === 'number'
        ? (error as Error & { status?: number }).status!
        : undefined;

    if (status !== undefined && RETRIABLE_STATUS_CODES.has(status)) {
      return true;
    }

    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'ETIMEDOUT') {
      return true;
    }

    return isRetriableMessage(error.message);
  }

  // Default: try the next provider for unknown provider-side failures.
  return true;
};

/** Maps a provider name to a human-readable label for logs and UI. */
export const formatProviderLabel = (provider: AIProviderName): string => {
  switch (provider) {
    case 'openai':
      return 'OpenAI';
    case 'openrouter':
      return 'OpenRouter';
    case 'gemini':
      return 'Gemini';
    case 'ollama':
      return 'Ollama';
    default:
      return provider;
  }
};

/** Builds a user-facing fallback notice. */
export const buildFallbackMessage = (
  failedProvider: AIProviderName,
  nextProvider: AIProviderName,
  reason: string
): string => {
  const failed = formatProviderLabel(failedProvider);
  const next = formatProviderLabel(nextProvider);

  if (nextProvider === 'ollama') {
    return `${failed} ${reason}. Using local ${next}.`;
  }

  return `${failed} ${reason}. Automatically switched to ${next}.`;
};

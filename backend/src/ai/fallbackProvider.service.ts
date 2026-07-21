import { env } from '../config/env.js';
import { AppError } from '../shared/errors/AppError.js';
import {
  buildFallbackMessage,
  formatProviderLabel,
  isRetriableError,
} from './errors.js';
import { aiLogger } from './logger.js';
import { createGeminiProvider } from './providers/gemini.provider.js';
import { createOllamaProvider } from './providers/ollama.provider.js';
import { createOpenAIProvider } from './providers/openai.provider.js';
import { createOpenRouterProvider } from './providers/openrouter.provider.js';
import { summarizeError } from './providers/base.provider.js';
import type {
  FeatureDocumentationPromptInput,
} from '../prompts/feature-documentation.js';
import type { FeatureDocumentationResponse } from '../types/features.js';
import type {
  AIProvider,
  AIProviderName,
  AiGenerationMetadata,
  AiOperationResult,
  AiProviderAttempt,
  AnalysisResult,
  ProjectAnalysisInput,
  TokenUsage,
} from './types.js';

type ProviderOperation =
  | 'analyzeProject'
  | 'generateReadme'
  | 'generateFeatureDocs'
  | 'generateApiDocs'
  | 'generateFeatureDocumentation';

const providerFactories: Record<AIProviderName, () => AIProvider> = {
  openai: createOpenAIProvider,
  openrouter: createOpenRouterProvider,
  gemini: createGeminiProvider,
  ollama: createOllamaProvider,
};

/** Creates a provider instance by name. */
export const createProvider = (name: AIProviderName): AIProvider =>
  providerFactories[name]();

/** Returns providers in fallback order starting from the configured primary. */
export const resolveProviderChain = (
  primary: AIProviderName = env.aiProvider
): AIProviderName[] => {
  const order: AIProviderName[] = [
    'openai',
    'openrouter',
    'gemini',
    'ollama',
  ];

  const startIndex = order.indexOf(primary);
  if (startIndex <= 0) {
    return order;
  }

  return [...order.slice(startIndex), ...order.slice(0, startIndex)];
};

const mergeUsage = (
  current: TokenUsage | undefined,
  next: TokenUsage | undefined
): TokenUsage | undefined => {
  if (!next) return current;
  if (!current) return next;

  return {
    totalTokens: (current.totalTokens ?? 0) + (next.totalTokens ?? 0),
    promptTokens: (current.promptTokens ?? 0) + (next.promptTokens ?? 0),
    completionTokens:
      (current.completionTokens ?? 0) + (next.completionTokens ?? 0),
  };
};

const humanizeFailureReason = (error: unknown): string => {
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('429') || message.includes('rate limit')) {
    return 'rate limit exceeded';
  }
  if (message.includes('quota')) {
    return 'quota exceeded';
  }
  if (message.includes('insufficient credits') || message.includes('402')) {
    return 'insufficient credits';
  }
  if (message.includes('invalid api key') || message.includes('unauthorized')) {
    return 'authentication failed';
  }
  if (message.includes('timeout') || message.includes('timed out')) {
    return 'timed out';
  }
  if (message.includes('connection refused') || message.includes('econnrefused')) {
    return 'unavailable';
  }
  if (message.includes('unavailable')) {
    return 'unavailable';
  }

  return summarizeError(error);
};

/**
 * Executes an AI operation with automatic provider fallback.
 * Retries once per provider in the configured chain without user interaction.
 */
export class FallbackAIProviderService {
  private readonly providers: AIProvider[];

  constructor(
    primaryProvider: AIProviderName = env.aiProvider,
    providers?: AIProvider[]
  ) {
    if (providers) {
      this.providers = providers;
      return;
    }

    this.providers = resolveProviderChain(primaryProvider)
      .map((name) => createProvider(name))
      .filter((provider) => provider.isAvailable());
  }

  private getAvailableProviders(): AIProvider[] {
    return this.providers;
  }

  private async executeWithFallback<T>(
    _operation: ProviderOperation,
    runner: (provider: AIProvider) => Promise<{ data: T; usage?: TokenUsage }>
  ): Promise<AiOperationResult<T>> {
    const providers = this.getAvailableProviders();

    if (providers.length === 0) {
      throw new AppError(
        'No AI providers are configured. Set at least one API key or configure Ollama.',
        503
      );
    }

    const startedAt = Date.now();
    const attempts: AiProviderAttempt[] = [];
    const messages: string[] = [];
    let usage: TokenUsage | undefined;
    let primaryProvider: AIProviderName | undefined;
    let successfulProvider: AIProviderName | undefined;
    let lastError: unknown;

    for (let index = 0; index < providers.length; index += 1) {
      const provider = providers[index]!;
      const attemptStartedAt = Date.now();

      if (index === 0) {
        primaryProvider = provider.name;
        aiLogger.usingProvider(provider.name);
      } else {
        const previousProvider = providers[index - 1]!.name;
        const reason = humanizeFailureReason(lastError);
        messages.push(
          buildFallbackMessage(previousProvider, provider.name, reason)
        );
        aiLogger.switchingProvider(provider.name);
      }

      try {
        const result = await runner(provider);
        usage = mergeUsage(usage, result.usage);
        successfulProvider = provider.name;

        attempts.push({
          provider: provider.name,
          success: true,
          durationMs: Date.now() - attemptStartedAt,
        });

        aiLogger.providerSuccess(provider.name);

        const metadata: AiGenerationMetadata = {
          provider: primaryProvider ?? provider.name,
          fallbackProvider:
            successfulProvider !== primaryProvider ? successfulProvider : undefined,
          status:
            successfulProvider !== primaryProvider ? 'fallback' : 'success',
          generationTimeMs: Date.now() - startedAt,
          totalTokens: usage?.totalTokens,
          promptTokens: usage?.promptTokens,
          completionTokens: usage?.completionTokens,
          messages,
          attempts,
        };

        return { data: result.data, metadata };
      } catch (error) {
        lastError = error;
        const reason = summarizeError(error);

        attempts.push({
          provider: provider.name,
          success: false,
          error: reason,
          durationMs: Date.now() - attemptStartedAt,
        });

        aiLogger.providerFailed(provider.name, reason);

        const hasNextProvider = index < providers.length - 1;
        if (!hasNextProvider || !isRetriableError(error)) {
          break;
        }
      }
    }

    const attemptSummary = attempts
      .map((attempt) => {
        const label = formatProviderLabel(attempt.provider);
        return attempt.success
          ? `${label}: success`
          : `${label}: ${attempt.error ?? 'failed'}`;
      })
      .join('; ');

    throw new AppError(
      `All configured AI providers failed. ${attemptSummary}. ${
        lastError instanceof Error ? lastError.message : 'Unknown error.'
      }`,
      502
    );
  }

  analyzeProject(
    input: ProjectAnalysisInput
  ): Promise<AiOperationResult<AnalysisResult>> {
    return this.executeWithFallback('analyzeProject', async (provider) => ({
      data: await provider.analyzeProject(input),
    }));
  }

  generateReadme(
    input: ProjectAnalysisInput
  ): Promise<AiOperationResult<string>> {
    return this.executeWithFallback('generateReadme', async (provider) => ({
      data: await provider.generateReadme(input),
    }));
  }

  generateFeatureDocs(
    input: ProjectAnalysisInput
  ): Promise<AiOperationResult<string>> {
    return this.executeWithFallback('generateFeatureDocs', async (provider) => ({
      data: await provider.generateFeatureDocs(input),
    }));
  }

  generateApiDocs(
    input: ProjectAnalysisInput
  ): Promise<AiOperationResult<string>> {
    return this.executeWithFallback('generateApiDocs', async (provider) => ({
      data: await provider.generateApiDocs(input),
    }));
  }

  generateFeatureDocumentation(
    input: FeatureDocumentationPromptInput
  ): Promise<AiOperationResult<FeatureDocumentationResponse>> {
    return this.executeWithFallback(
      'generateFeatureDocumentation',
      async (provider) => ({
        data: await provider.generateFeatureDocumentation(input),
      })
    );
  }
}

let fallbackService: FallbackAIProviderService | null = null;

/** Returns the singleton fallback-aware AI service. */
export const getAIProviderService = (): FallbackAIProviderService => {
  if (!fallbackService) {
    fallbackService = new FallbackAIProviderService(env.aiProvider);
  }
  return fallbackService;
};

/** @internal Resets the singleton for tests. */
export const resetAIProviderServiceForTests = (): void => {
  fallbackService = null;
};

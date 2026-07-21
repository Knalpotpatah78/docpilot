import type { z } from 'zod';
import type { DocumentationAnalysis } from '../types/documentation.js';
import type { FeatureDocumentationPromptInput } from '../prompts/feature-documentation.js';
import type { FeatureDocumentationResponse } from '../types/features.js';
import type { RepositoryScanResult } from '../types/scan.js';

/** Supported AI provider identifiers. */
export type AIProviderName = 'openai' | 'openrouter' | 'gemini' | 'ollama';

/** Default fallback order when the primary provider fails. */
export const FALLBACK_PROVIDER_ORDER: readonly AIProviderName[] = [
  'openai',
  'openrouter',
  'gemini',
  'ollama',
] as const;

/** Structured documentation produced by project analysis. */
export type AnalysisResult = DocumentationAnalysis & {
  /** Optional API reference markdown when generated separately. */
  apiDocumentation?: string;
};

/** Repository context passed to documentation AI methods. */
export type ProjectAnalysisInput = {
  rootPath: string;
  scan: RepositoryScanResult;
  /** Pre-built JSON context; computed automatically when omitted. */
  analysisContext?: string;
};

/** Token usage reported by a provider when available. */
export type TokenUsage = {
  totalTokens?: number;
  promptTokens?: number;
  completionTokens?: number;
};

/** Result of a single provider attempt. */
export type AiProviderAttempt = {
  provider: AIProviderName;
  success: boolean;
  error?: string;
  durationMs: number;
};

/** Metadata returned with every AI operation for observability and UI display. */
export type AiGenerationMetadata = {
  provider: AIProviderName;
  fallbackProvider?: AIProviderName;
  status: 'success' | 'fallback';
  generationTimeMs: number;
  totalTokens?: number;
  promptTokens?: number;
  completionTokens?: number;
  /** User-facing notices, e.g. quota exceeded with automatic fallback. */
  messages: string[];
  attempts: AiProviderAttempt[];
};

/** Wraps AI output with generation metadata. */
export type AiOperationResult<T> = {
  data: T;
  metadata: AiGenerationMetadata;
};

/**
 * Provider contract for all documentation AI capabilities.
 * Adding a new provider requires implementing this interface only.
 */
export interface AIProvider {
  readonly name: AIProviderName;

  /** Whether the provider is configured and eligible for use. */
  isAvailable(): boolean;

  analyzeProject(input: ProjectAnalysisInput): Promise<AnalysisResult>;

  generateReadme(input: ProjectAnalysisInput): Promise<string>;

  generateFeatureDocs(input: ProjectAnalysisInput): Promise<string>;

  generateApiDocs(input: ProjectAnalysisInput): Promise<string>;

  generateFeatureDocumentation(
    input: FeatureDocumentationPromptInput
  ): Promise<FeatureDocumentationResponse>;
}

/** Chat message shape shared by HTTP-based providers. */
export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

/** Options for structured JSON generation via chat-style APIs. */
export type StructuredJsonRequest<T> = {
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  label: string;
};

/** Raw response from a chat completion call. */
export type ChatCompletionResult = {
  text: string;
  usage?: TokenUsage;
};

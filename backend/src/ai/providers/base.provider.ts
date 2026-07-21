import {
  FEATURE_DOCUMENTATION_SYSTEM_PROMPT,
  buildFeatureDocumentationUserPrompt,
  type FeatureDocumentationPromptInput,
} from '../../prompts/feature-documentation.js';
import { documentationAnalysisInputSchema } from '../../types/documentation.js';
import {
  featureDocumentationResponseSchema,
  type FeatureDocumentationResponse,
} from '../../types/features.js';
import {
  API_DOCS_SYSTEM_PROMPT,
  DOCUMENTATION_SYSTEM_PROMPT,
  FEATURE_DOCS_SYSTEM_PROMPT,
  README_SYSTEM_PROMPT,
  buildAnalyzeProjectUserPrompt,
  buildApiDocsUserPrompt,
  buildFeatureDocsUserPrompt,
  buildReadmeUserPrompt,
} from '../prompts/documentation.js';
import { resolveAnalysisContext } from '../utils/contextBuilder.js';
import {
  describeSchemaForPrompt,
  parseStructuredJsonResponse,
} from '../utils/structuredJson.js';
import type {
  AIProvider,
  AIProviderName,
  AnalysisResult,
  ChatCompletionResult,
  ChatMessage,
  ProjectAnalysisInput,
  StructuredJsonRequest,
} from '../types.js';

export type ChatCompletionHandler = (
  messages: ChatMessage[]
) => Promise<ChatCompletionResult>;

/**
 * Shared provider implementation for chat-completion based backends.
 * Concrete providers only supply transport and availability checks.
 */
export abstract class BaseChatAIProvider implements AIProvider {
  abstract readonly name: AIProviderName;

  abstract isAvailable(): boolean;

  protected abstract completeChat(
    messages: ChatMessage[],
    options?: { json?: boolean }
  ): Promise<ChatCompletionResult>;

  protected async requestStructuredJson<T>(
    request: StructuredJsonRequest<T>
  ): Promise<{ data: T; usage?: ChatCompletionResult['usage'] }> {
    const schemaDescription = describeSchemaForPrompt(request.schema);
    const messages: ChatMessage[] = [
      ...request.messages,
      {
        role: 'user',
        content: `Return ONLY one JSON object. Fill every field with real content. Use exactly these property names (no markdown fences, no schema wrappers):\n\n${schemaDescription}`,
      },
    ];
    const response = await this.completeChat(messages, { json: true });
    return parseStructuredJsonResponse(response, request);
  }

  protected async requestText(messages: ChatMessage[]): Promise<string> {
    const response = await this.completeChat(messages, { json: false });
    return response.text.trim();
  }

  async analyzeProject(input: ProjectAnalysisInput): Promise<AnalysisResult> {
    const analysisContext = await resolveAnalysisContext(input);
    const { data } = await this.requestStructuredJson({
      messages: [
        { role: 'system', content: DOCUMENTATION_SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildAnalyzeProjectUserPrompt(analysisContext),
        },
      ],
      schema: documentationAnalysisInputSchema,
      label: 'Documentation analysis',
    });

    return data;
  }

  async generateReadme(input: ProjectAnalysisInput): Promise<string> {
    const analysisContext = await resolveAnalysisContext(input);
    return this.requestText([
      { role: 'system', content: README_SYSTEM_PROMPT },
      { role: 'user', content: buildReadmeUserPrompt(analysisContext) },
    ]);
  }

  async generateFeatureDocs(input: ProjectAnalysisInput): Promise<string> {
    const analysisContext = await resolveAnalysisContext(input);
    return this.requestText([
      { role: 'system', content: FEATURE_DOCS_SYSTEM_PROMPT },
      { role: 'user', content: buildFeatureDocsUserPrompt(analysisContext) },
    ]);
  }

  async generateApiDocs(input: ProjectAnalysisInput): Promise<string> {
    const analysisContext = await resolveAnalysisContext(input);
    return this.requestText([
      { role: 'system', content: API_DOCS_SYSTEM_PROMPT },
      { role: 'user', content: buildApiDocsUserPrompt(analysisContext) },
    ]);
  }

  async generateFeatureDocumentation(
    input: FeatureDocumentationPromptInput
  ): Promise<FeatureDocumentationResponse> {
    const { data } = await this.requestStructuredJson({
      messages: [
        { role: 'system', content: FEATURE_DOCUMENTATION_SYSTEM_PROMPT },
        {
          role: 'user',
          content: buildFeatureDocumentationUserPrompt(input),
        },
      ],
      schema: featureDocumentationResponseSchema,
      label: 'Feature documentation',
    });

    return data;
  }
}

/** Merges token usage from multiple calls, summing numeric fields. */
export const mergeTokenUsage = (
  ...usages: Array<ChatCompletionResult['usage'] | undefined>
): ChatCompletionResult['usage'] | undefined => {
  const totals = {
    totalTokens: 0,
    promptTokens: 0,
    completionTokens: 0,
  };

  for (const usage of usages) {
    if (!usage) continue;
    totals.totalTokens += usage.totalTokens ?? 0;
    totals.promptTokens += usage.promptTokens ?? 0;
    totals.completionTokens += usage.completionTokens ?? 0;
  }

  if (
    totals.totalTokens === 0 &&
    totals.promptTokens === 0 &&
    totals.completionTokens === 0
  ) {
    return undefined;
  }

  return totals;
};

/** Converts an unknown error into a concise reason string for logs. */
export const summarizeError = (error: unknown): string => {
  if (error instanceof Error) {
    const status = (error as Error & { status?: number }).status;
    if (status) {
      return `${status}`;
    }
    return error.message || 'unknown error';
  }

  return 'unknown error';
};

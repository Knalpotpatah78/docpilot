import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import type { z } from 'zod';
import { env } from '../../config/env.js';
import {
  FEATURE_DOCUMENTATION_SYSTEM_PROMPT,
  buildFeatureDocumentationUserPrompt,
  type FeatureDocumentationPromptInput,
} from '../../prompts/feature-documentation.js';
import { validateAiResponse } from '../../shared/ai/parseAiJson.js';
import {
  documentationAnalysisInputSchema,
  documentationAnalysisSchema,
} from '../../types/documentation.js';
import {
  featureDocumentationResponseSchema,
  type FeatureDocumentationResponse,
} from '../../types/features.js';
import { ProviderError } from '../errors.js';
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
import type {
  AIProvider,
  AIProviderName,
  AnalysisResult,
  ChatCompletionResult,
  ProjectAnalysisInput,
} from '../types.js';

let client: OpenAI | null = null;

const getClient = (): OpenAI => {
  if (!client) {
    client = new OpenAI({ apiKey: env.openaiApiKey });
  }
  return client;
};

const mapUsage = (
  usage?: OpenAI.Responses.ResponseUsage | null
): ChatCompletionResult['usage'] | undefined => {
  if (!usage) return undefined;

  return {
    totalTokens: usage.total_tokens,
    promptTokens: usage.input_tokens,
    completionTokens: usage.output_tokens,
  };
};

const wrapOpenAiError = (
  provider: AIProviderName,
  error: unknown
): ProviderError => {
  if (error instanceof ProviderError) {
    return error;
  }

  const status =
    typeof (error as Error & { status?: number }).status === 'number'
      ? (error as Error & { status?: number }).status
      : undefined;

  const message =
    error instanceof Error ? error.message : 'OpenAI request failed.';

  return new ProviderError(provider, message, {
    statusCode: status,
    cause: error,
  });
};

/**
 * OpenAI provider using the Responses API for structured JSON output.
 */
export class OpenAIProvider implements AIProvider {
  readonly name = 'openai' as const;

  isAvailable(): boolean {
    return Boolean(env.openaiApiKey);
  }

  private async parseStructured<T>(
    options: Parameters<OpenAI['responses']['parse']>[0],
    formatSchema: z.ZodType,
    validateSchema: z.ZodType<T>,
    schemaName: string,
    label: string
  ): Promise<{ data: T; usage?: ChatCompletionResult['usage'] }> {
    try {
      const response = await getClient().responses.parse({
        ...options,
        text: {
          format: zodTextFormat(formatSchema, schemaName),
        },
      });

      const data = validateAiResponse(
        {
          output_parsed: response.output_parsed,
          output_text: response.output_text,
        },
        validateSchema,
        { label }
      ) as T;

      return { data, usage: mapUsage(response.usage) };
    } catch (error) {
      throw wrapOpenAiError(this.name, error);
    }
  }

  private async generateText(
    systemPrompt: string,
    userPrompt: string
  ): Promise<string> {
    try {
      const response = await getClient().responses.create({
        model: env.openaiModel,
        input: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [{ type: 'input_text', text: userPrompt }],
          },
        ],
      });

      const text = response.output_text?.trim();
      if (!text) {
        throw new ProviderError(this.name, 'OpenAI returned an empty response.');
      }

      return text;
    } catch (error) {
      throw wrapOpenAiError(this.name, error);
    }
  }

  async analyzeProject(input: ProjectAnalysisInput): Promise<AnalysisResult> {
    const analysisContext = await resolveAnalysisContext(input);
    const { data } = await this.parseStructured<AnalysisResult>(
      {
        model: env.openaiModel,
        input: [
          { role: 'system', content: DOCUMENTATION_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: buildAnalyzeProjectUserPrompt(analysisContext),
              },
            ],
          },
        ],
      },
      documentationAnalysisSchema,
      documentationAnalysisInputSchema,
      'repository_documentation',
      'Documentation analysis'
    );

    return data;
  }

  async generateReadme(input: ProjectAnalysisInput): Promise<string> {
    const analysisContext = await resolveAnalysisContext(input);
    return this.generateText(
      README_SYSTEM_PROMPT,
      buildReadmeUserPrompt(analysisContext)
    );
  }

  async generateFeatureDocs(input: ProjectAnalysisInput): Promise<string> {
    const analysisContext = await resolveAnalysisContext(input);
    return this.generateText(
      FEATURE_DOCS_SYSTEM_PROMPT,
      buildFeatureDocsUserPrompt(analysisContext)
    );
  }

  async generateApiDocs(input: ProjectAnalysisInput): Promise<string> {
    const analysisContext = await resolveAnalysisContext(input);
    return this.generateText(
      API_DOCS_SYSTEM_PROMPT,
      buildApiDocsUserPrompt(analysisContext)
    );
  }

  async generateFeatureDocumentation(
    input: FeatureDocumentationPromptInput
  ): Promise<FeatureDocumentationResponse> {
    const { data } = await this.parseStructured<FeatureDocumentationResponse>(
      {
        model: env.openaiModel,
        input: [
          { role: 'system', content: FEATURE_DOCUMENTATION_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: buildFeatureDocumentationUserPrompt(input),
              },
            ],
          },
        ],
      },
      featureDocumentationResponseSchema,
      featureDocumentationResponseSchema,
      'feature_documentation',
      'Feature documentation'
    );

    return data;
  }
}

export const createOpenAIProvider = (): OpenAIProvider => new OpenAIProvider();

/** @internal Resets the singleton for tests. */
export const resetOpenAIClientForTests = (): void => {
  client = null;
};

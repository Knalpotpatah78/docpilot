import OpenAI from 'openai';
import { env } from '../../config/env.js';
import { ProviderError } from '../errors.js';
import { BaseChatAIProvider } from './base.provider.js';
import type {
  ChatCompletionResult,
  ChatMessage,
} from '../types.js';

let client: OpenAI | null = null;

const getClient = (): OpenAI => {
  if (!client) {
    client = new OpenAI({
      apiKey: env.openrouterApiKey,
      baseURL: 'https://openrouter.ai/api/v1',
      defaultHeaders: {
        'HTTP-Referer': 'https://docpilot.ai',
        'X-Title': 'DocPilot AI',
      },
    });
  }
  return client;
};

/**
 * OpenRouter provider using the OpenAI-compatible chat completions API.
 */
export class OpenRouterProvider extends BaseChatAIProvider {
  readonly name = 'openrouter' as const;

  isAvailable(): boolean {
    return Boolean(env.openrouterApiKey);
  }

  protected async completeChat(
    messages: ChatMessage[],
    options?: { json?: boolean }
  ): Promise<ChatCompletionResult> {
    try {
      const response = await getClient().chat.completions.create({
        model: env.openrouterModel,
        messages: messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
        ...(options?.json ? { response_format: { type: 'json_object' } } : {}),
      });

      const text = response.choices[0]?.message?.content?.trim();
      if (!text) {
        throw new ProviderError(this.name, 'OpenRouter returned an empty response.');
      }

      return {
        text,
        usage: response.usage
          ? {
              totalTokens: response.usage.total_tokens,
              promptTokens: response.usage.prompt_tokens,
              completionTokens: response.usage.completion_tokens,
            }
          : undefined,
      };
    } catch (error) {
      if (error instanceof ProviderError) {
        throw error;
      }

      const status =
        typeof (error as Error & { status?: number }).status === 'number'
          ? (error as Error & { status?: number }).status
          : undefined;

      const message =
        error instanceof Error ? error.message : 'OpenRouter request failed.';

      throw new ProviderError(this.name, message, {
        statusCode: status,
        cause: error,
      });
    }
  }
}

export const createOpenRouterProvider = (): OpenRouterProvider =>
  new OpenRouterProvider();

/** @internal Exported for tests */
export const resetOpenRouterClientForTests = (): void => {
  client = null;
};

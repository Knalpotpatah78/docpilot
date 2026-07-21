import { env } from '../../config/env.js';
import { ProviderError } from '../errors.js';
import { BaseChatAIProvider } from './base.provider.js';
import type { ChatCompletionResult, ChatMessage } from '../types.js';

type OllamaChatResponse = {
  message?: {
    content?: string;
  };
  eval_count?: number;
  prompt_eval_count?: number;
};

/**
 * Ollama provider for local model inference via the Ollama HTTP API.
 */
export class OllamaProvider extends BaseChatAIProvider {
  readonly name = 'ollama' as const;

  isAvailable(): boolean {
    return Boolean(env.ollamaBaseUrl?.trim());
  }

  protected async completeChat(
    messages: ChatMessage[],
    options?: { json?: boolean }
  ): Promise<ChatCompletionResult> {
    const url = new URL('/api/chat', env.ollamaBaseUrl);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.ollamaModel,
          messages,
          stream: false,
          ...(options?.json ? { format: 'json' } : {}),
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new ProviderError(
          this.name,
          errorText || `Ollama request failed with status ${response.status}.`,
          { statusCode: response.status }
        );
      }

      const payload = (await response.json()) as OllamaChatResponse;
      const text = payload.message?.content?.trim();

      if (!text) {
        throw new ProviderError(this.name, 'Ollama returned an empty response.');
      }

      const promptTokens = payload.prompt_eval_count;
      const completionTokens = payload.eval_count;

      return {
        text,
        usage:
          promptTokens !== undefined || completionTokens !== undefined
            ? {
                promptTokens,
                completionTokens,
                totalTokens: (promptTokens ?? 0) + (completionTokens ?? 0),
              }
            : undefined,
      };
    } catch (error) {
      if (error instanceof ProviderError) {
        throw error;
      }

      throw new ProviderError(
        this.name,
        error instanceof Error ? error.message : 'Ollama request failed.',
        { cause: error }
      );
    }
  }
}

export const createOllamaProvider = (): OllamaProvider => new OllamaProvider();

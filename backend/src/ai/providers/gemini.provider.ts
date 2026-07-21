import { env } from '../../config/env.js';
import { ProviderError } from '../errors.js';
import { BaseChatAIProvider } from './base.provider.js';
import type { ChatCompletionResult, ChatMessage } from '../types.js';

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    totalTokenCount?: number;
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
  error?: {
    message?: string;
    code?: number;
  };
};

/**
 * Google Gemini provider using the Generative Language REST API.
 */
export class GeminiProvider extends BaseChatAIProvider {
  readonly name = 'gemini' as const;

  isAvailable(): boolean {
    return Boolean(env.geminiApiKey);
  }

  protected async completeChat(
    messages: ChatMessage[],
    options?: { json?: boolean }
  ): Promise<ChatCompletionResult> {
    const systemInstruction = messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');

    const contents = messages
      .filter((message) => message.role !== 'system')
      .map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.content }],
      }));

    const url = new URL(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent`
    );
    url.searchParams.set('key', env.geminiApiKey);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: systemInstruction
            ? { parts: [{ text: systemInstruction }] }
            : undefined,
          contents,
          generationConfig: {
            ...(options?.json
              ? { responseMimeType: 'application/json' }
              : {}),
          },
        }),
      });

      const payload = (await response.json()) as GeminiResponse;

      if (!response.ok) {
        throw new ProviderError(
          this.name,
          payload.error?.message || `Gemini request failed with status ${response.status}.`,
          { statusCode: response.status }
        );
      }

      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) {
        throw new ProviderError(this.name, 'Gemini returned an empty response.');
      }

      return {
        text,
        usage: payload.usageMetadata
          ? {
              totalTokens: payload.usageMetadata.totalTokenCount,
              promptTokens: payload.usageMetadata.promptTokenCount,
              completionTokens: payload.usageMetadata.candidatesTokenCount,
            }
          : undefined,
      };
    } catch (error) {
      if (error instanceof ProviderError) {
        throw error;
      }

      throw new ProviderError(
        this.name,
        error instanceof Error ? error.message : 'Gemini request failed.',
        { cause: error }
      );
    }
  }
}

export const createGeminiProvider = (): GeminiProvider => new GeminiProvider();

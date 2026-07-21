import { formatProviderLabel } from './errors.js';
import type { AIProviderName } from './types.js';

/** Lightweight logger for AI provider operations. */
export const aiLogger = {
  info(message: string): void {
    console.log(`[AI] ${message}`);
  },

  warn(message: string): void {
    console.warn(`[AI] ${message}`);
  },

  usingProvider(provider: AIProviderName): void {
    this.info(`Using ${formatProviderLabel(provider)}...`);
  },

  providerFailed(provider: AIProviderName, reason: string): void {
    this.warn(`${formatProviderLabel(provider)} failed (${reason})`);
  },

  switchingProvider(nextProvider: AIProviderName): void {
    this.info(`Switching to ${formatProviderLabel(nextProvider)}...`);
  },

  providerSuccess(provider: AIProviderName): void {
    this.info(`${formatProviderLabel(provider)} success.`);
  },
};

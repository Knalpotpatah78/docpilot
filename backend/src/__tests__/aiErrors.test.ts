import {
  ProviderError,
  buildFallbackMessage,
  formatProviderLabel,
  isRetriableError,
  isRetriableMessage,
} from '../ai/errors.js';

describe('isRetriableMessage', () => {
  it('detects rate limits and quota errors', () => {
    expect(isRetriableMessage('Request failed with status 429')).toBe(true);
    expect(isRetriableMessage('You exceeded your current quota')).toBe(true);
    expect(isRetriableMessage('Rate limit reached')).toBe(true);
  });

  it('detects network and timeout failures', () => {
    expect(isRetriableMessage('connect ECONNREFUSED')).toBe(true);
    expect(isRetriableMessage('Request timed out')).toBe(true);
    expect(isRetriableMessage('Service unavailable')).toBe(true);
  });

  it('returns false for unrelated validation errors', () => {
    expect(isRetriableMessage('Missing required field: name')).toBe(false);
  });

  it('detects billing and credit errors', () => {
    expect(isRetriableMessage('402 Insufficient credits')).toBe(true);
    expect(isRetriableMessage('billing issue')).toBe(true);
  });
});

describe('isRetriableError', () => {
  it('marks ProviderError as retriable when configured', () => {
    const error = new ProviderError('openai', 'quota exceeded', {
      retriable: true,
    });
    expect(isRetriableError(error)).toBe(true);
  });

  it('marks non-retriable ProviderError correctly', () => {
    const error = new ProviderError('openai', 'invalid schema', {
      retriable: false,
    });
    expect(isRetriableError(error)).toBe(false);
  });
});

describe('formatProviderLabel', () => {
  it('returns human-readable provider names', () => {
    expect(formatProviderLabel('openai')).toBe('OpenAI');
    expect(formatProviderLabel('openrouter')).toBe('OpenRouter');
    expect(formatProviderLabel('gemini')).toBe('Gemini');
    expect(formatProviderLabel('ollama')).toBe('Ollama');
  });
});

describe('buildFallbackMessage', () => {
  it('builds a user-facing fallback notice', () => {
    expect(buildFallbackMessage('openai', 'openrouter', 'quota exceeded')).toBe(
      'OpenAI quota exceeded. Automatically switched to OpenRouter.'
    );
  });

  it('uses local wording for Ollama fallback', () => {
    expect(buildFallbackMessage('gemini', 'ollama', 'unavailable')).toBe(
      'Gemini unavailable. Using local Ollama.'
    );
  });
});

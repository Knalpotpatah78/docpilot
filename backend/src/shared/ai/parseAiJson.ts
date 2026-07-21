import { z } from 'zod';
import { AppError } from '../errors/AppError.js';

export type AiResponseLike = {
  output_parsed?: unknown | null;
  output_text?: string | null;
};

export type ValidateAiResponseOptions = {
  /** Human-readable label used in error messages (e.g. "Documentation analysis"). */
  label?: string;
};

const formatZodIssues = (error: z.ZodError): string => {
  const issues = error.issues.slice(0, 5).map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
    return `${path}: ${issue.message}`;
  });

  const suffix =
    error.issues.length > 5
      ? ` (+${error.issues.length - 5} more)`
      : '';

  return `${issues.join('; ')}${suffix}`;
};

/** Removes surrounding markdown code fences commonly returned by LLMs. */
export const stripMarkdownFences = (text: string): string => {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json|JSON)?\s*\r?\n?([\s\S]*?)\r?\n?```$/);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  return trimmed
    .replace(/^```(?:json|JSON)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
};

/**
 * Extracts the outermost JSON object or array from mixed prose + JSON text.
 */
export const extractJsonCandidate = (text: string): string => {
  const trimmed = text.trim();
  const objectStart = trimmed.indexOf('{');
  const arrayStart = trimmed.indexOf('[');

  let start = -1;
  let endChar = '}';

  if (objectStart === -1 && arrayStart === -1) {
    return trimmed;
  }

  if (objectStart === -1 || (arrayStart !== -1 && arrayStart < objectStart)) {
    start = arrayStart;
    endChar = ']';
  } else {
    start = objectStart;
    endChar = '}';
  }

  const end = trimmed.lastIndexOf(endChar);
  if (start === -1 || end === -1 || end <= start) {
    return trimmed;
  }

  return trimmed.slice(start, end + 1);
};

/**
 * Applies lightweight repairs for common LLM JSON mistakes
 * (fences, leading prose, trailing commas).
 */
export const repairJsonText = (text: string): string => {
  let candidate = extractJsonCandidate(stripMarkdownFences(text));

  // Remove trailing commas before } or ]
  candidate = candidate.replace(/,\s*(?=[}\]])/g, '');

  return candidate.trim();
};

const tryParseJson = (text: string): unknown | undefined => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

const uniqueNonEmpty = (values: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
};

/**
 * Validates an OpenAI structured response against a Zod schema.
 * If `output_parsed` is missing or invalid, attempts to repair and parse
 * `output_text`. Throws a meaningful AppError on failure — never crashes.
 */
export const validateAiResponse = <T>(
  response: AiResponseLike | null | undefined,
  schema: z.ZodType<T>,
  options?: ValidateAiResponseOptions
): T => {
  const label = options?.label?.trim() || 'AI';

  try {
    if (response == null) {
      throw new AppError(
        `${label} returned an empty response. Please try again.`,
        502
      );
    }

    if (response.output_parsed != null) {
      const parsedResult = schema.safeParse(response.output_parsed);
      if (parsedResult.success) {
        return parsedResult.data;
      }
    }

    const rawText =
      typeof response.output_text === 'string' ? response.output_text.trim() : '';

    if (rawText) {
      const candidates = uniqueNonEmpty([
        rawText,
        stripMarkdownFences(rawText),
        repairJsonText(rawText),
      ]);

      let lastSchemaError: z.ZodError | undefined;

      for (const candidate of candidates) {
        const jsonValue = tryParseJson(candidate);
        if (jsonValue === undefined) {
          continue;
        }

        const repairedResult = schema.safeParse(jsonValue);
        if (repairedResult.success) {
          return repairedResult.data;
        }

        lastSchemaError = repairedResult.error;
      }

      if (lastSchemaError) {
        throw new AppError(
          `${label} returned JSON that does not match the expected schema: ${formatZodIssues(lastSchemaError)}`,
          502
        );
      }

      throw new AppError(
        `${label} returned invalid JSON that could not be repaired. Please try again.`,
        502
      );
    }

    if (response.output_parsed != null) {
      const failed = schema.safeParse(response.output_parsed);
      if (!failed.success) {
        throw new AppError(
          `${label} returned JSON that does not match the expected schema: ${formatZodIssues(failed.error)}`,
          502
        );
      }
    }

    throw new AppError(
      `${label} returned an empty or unparseable response. Please try again.`,
      502
    );
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    const detail =
      error instanceof Error && error.message
        ? error.message
        : 'unknown error';

    throw new AppError(
      `${label} response could not be validated: ${detail}`,
      502
    );
  }
};

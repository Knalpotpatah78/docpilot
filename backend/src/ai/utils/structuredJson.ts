import { z } from 'zod';
import { validateAiResponse } from '../../shared/ai/parseAiJson.js';
import type { ChatCompletionResult, StructuredJsonRequest } from '../types.js';

/**
 * Parses and validates structured JSON from a chat completion response.
 */
export const parseStructuredJsonResponse = <T>(
  response: ChatCompletionResult,
  request: StructuredJsonRequest<T>
): { data: T; usage?: ChatCompletionResult['usage'] } => {
  const data = validateAiResponse(
    { output_text: response.text },
    request.schema,
    { label: request.label }
  );

  return { data, usage: response.usage };
};

const exampleValueForJsonSchema = (node: Record<string, unknown>): unknown => {
  if (node.type === 'array') {
    const items = node.items;
    if (items && typeof items === 'object' && !Array.isArray(items)) {
      return [exampleValueForJsonSchema(items as Record<string, unknown>)];
    }
    return [];
  }

  if (node.type === 'object') {
    const properties = node.properties;
    if (!properties || typeof properties !== 'object' || Array.isArray(properties)) {
      return {};
    }

    const example: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(
      properties as Record<string, unknown>
    )) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        example[key] = exampleValueForJsonSchema(
          value as Record<string, unknown>
        );
      } else {
        example[key] = '';
      }
    }
    return example;
  }

  if (node.type === 'number' || node.type === 'integer') {
    return 0;
  }

  if (node.type === 'boolean') {
    return false;
  }

  return typeof node.description === 'string' && node.description.trim()
    ? `<${node.description}>`
    : '';
};

/**
 * Serializes a Zod schema as a compact filled-example JSON object for prompts.
 * Full JSON Schema tends to confuse smaller local models into echoing the schema.
 */
export const describeSchemaForPrompt = (schema: z.ZodType): string => {
  try {
    const jsonSchema = z.toJSONSchema(schema, {
      target: 'draft-7',
    }) as Record<string, unknown>;
    const example = exampleValueForJsonSchema(jsonSchema);
    return JSON.stringify(example, null, 2);
  } catch {
    const description = schema.description?.trim();
    if (description) {
      return description;
    }

    return 'Return valid JSON only matching the expected schema. No markdown fences or commentary.';
  }
};

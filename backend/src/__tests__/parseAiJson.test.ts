import { describe, expect, it } from '@jest/globals';
import { z } from 'zod';
import { AppError } from '../shared/errors/AppError.js';
import {
  extractJsonCandidate,
  repairJsonText,
  stripMarkdownFences,
  validateAiResponse,
} from '../shared/ai/parseAiJson.js';

const sampleSchema = z.object({
  projectSummary: z.string(),
  techStack: z.array(z.string()),
});

describe('stripMarkdownFences', () => {
  it('removes json code fences', () => {
    expect(stripMarkdownFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
  });
});

describe('extractJsonCandidate', () => {
  it('extracts an object from surrounding prose', () => {
    expect(
      extractJsonCandidate('Here is the result:\n{"ok":true}\nThanks!')
    ).toBe('{"ok":true}');
  });
});

describe('repairJsonText', () => {
  it('removes trailing commas', () => {
    expect(repairJsonText('{"a":1,}')).toBe('{"a":1}');
    expect(repairJsonText('{"items":[1,2,],}')).toBe('{"items":[1,2]}');
  });
});

describe('validateAiResponse', () => {
  it('returns validated output_parsed when valid', () => {
    const data = {
      projectSummary: 'A demo app',
      techStack: ['TypeScript'],
    };

    expect(
      validateAiResponse({ output_parsed: data }, sampleSchema, {
        label: 'Test',
      })
    ).toEqual(data);
  });

  it('repairs fenced invalid JSON from output_text', () => {
    const raw = `\`\`\`json
{
  "projectSummary": "Repaired summary",
  "techStack": ["Node",],
}
\`\`\``;

    expect(
      validateAiResponse(
        { output_parsed: null, output_text: raw },
        sampleSchema,
        { label: 'Test' }
      )
    ).toEqual({
      projectSummary: 'Repaired summary',
      techStack: ['Node'],
    });
  });

  it('repairs JSON wrapped in prose', () => {
    const raw =
      'Sure!\n{"projectSummary":"From prose","techStack":["Express"]}\nDone.';

    expect(
      validateAiResponse(
        { output_text: raw },
        sampleSchema,
        { label: 'Test' }
      )
    ).toEqual({
      projectSummary: 'From prose',
      techStack: ['Express'],
    });
  });

  it('throws a meaningful AppError when JSON cannot be repaired', () => {
    expect(() =>
      validateAiResponse(
        { output_text: 'not json at all {{{' },
        sampleSchema,
        { label: 'Documentation analysis' }
      )
    ).toThrow(AppError);

    try {
      validateAiResponse(
        { output_text: 'not json at all {{{' },
        sampleSchema,
        { label: 'Documentation analysis' }
      );
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(502);
      expect((error as AppError).message).toContain(
        'invalid JSON that could not be repaired'
      );
    }
  });

  it('throws when JSON parses but does not match the schema', () => {
    try {
      validateAiResponse(
        { output_text: '{"projectSummary":123,"techStack":"nope"}' },
        sampleSchema,
        { label: 'Feature documentation' }
      );
      throw new Error('expected validateAiResponse to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(502);
      expect((error as AppError).message).toContain(
        'does not match the expected schema'
      );
    }
  });

  it('throws for empty responses without crashing', () => {
    expect(() =>
      validateAiResponse(null, sampleSchema, { label: 'Test' })
    ).toThrow(AppError);

    expect(() =>
      validateAiResponse({}, sampleSchema, { label: 'Test' })
    ).toThrow(AppError);
  });
});

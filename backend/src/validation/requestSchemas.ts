import { z } from 'zod';
import { AppError } from '../shared/errors/AppError.js';

const unsafePathChars = /(\.\.|[/\\])/;

const artifactIdSchema = (fieldName: string) =>
  z
    .string({ error: `${fieldName} is required.` })
    .trim()
    .min(1, { error: `${fieldName} is required.` })
    .refine((value) => !unsafePathChars.test(value), {
      error: `Invalid ${fieldName}.`,
    });

export const uploadIdBodySchema = z.object(
  {
    uploadId: artifactIdSchema('uploadId'),
  },
  { error: 'Request body must be a JSON object.' }
);

export const repositoryPathBodySchema = z.object(
  {
    path: z
      .string({ error: 'path is required.' })
      .trim()
      .min(1, { error: 'path is required.' }),
  },
  { error: 'Request body must be a JSON object.' }
);

export const uploadIdParamSchema = z.object({
  uploadId: artifactIdSchema('uploadId'),
});

export const uploadIdQuerySchema = z.object({
  uploadId: artifactIdSchema('uploadId'),
});

export type UploadIdBody = z.infer<typeof uploadIdBodySchema>;
export type RepositoryPathBody = z.infer<typeof repositoryPathBodySchema>;

/**
 * Parses unknown input with a Zod schema, mapping failures to AppError(400).
 */
export const parseRequest = <T>(schema: z.ZodType<T>, data: unknown): T => {
  const result = schema.safeParse(data);

  if (!result.success) {
    const first = result.error.issues[0];
    throw new AppError(first?.message ?? 'Invalid request.', 400);
  }

  return result.data;
};

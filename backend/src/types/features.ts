import { z } from 'zod';

/**
 * A detected application feature inferred from repository structure.
 */
export type DetectedFeature = {
  /** Human-readable feature name (e.g. "Authentication"). */
  name: string;
  /** Short description of why / how the feature was detected. */
  description: string;
  /** Confidence in the range 0–1 (1 = very high certainty). */
  confidence: number;
  /** Relative POSIX paths of files associated with this feature. */
  files: string[];
  /** Route paths / patterns associated with this feature (when found). */
  routes: string[];
};

/** A single documented feature produced by the OpenAI Responses API. */
export const featureDocumentationItemSchema = z.object({
  name: z.string().describe('Concise feature title.'),
  description: z
    .string()
    .describe('What the feature does and how it shows up in the codebase.'),
  business_value: z
    .string()
    .describe('Why the feature matters to users or the business.'),
  main_files: z
    .array(z.string())
    .describe('Key relative file paths that implement the feature.'),
  related_routes: z
    .array(z.string())
    .describe('Route paths tied to the feature (empty if none).'),
  dependencies: z
    .array(z.string())
    .describe('Libraries, modules, or components the feature relies on.'),
  future_improvements: z
    .array(z.string())
    .describe('Actionable suggestions to strengthen the feature.'),
});

/** Structured feature documentation returned by the OpenAI Responses API. */
export const featureDocumentationResponseSchema = z.object({
  features: z
    .array(featureDocumentationItemSchema)
    .describe('Distinct product/application features inferred from the repository.'),
});

export type FeatureDocumentationItem = z.infer<
  typeof featureDocumentationItemSchema
>;
export type FeatureDocumentationResponse = z.infer<
  typeof featureDocumentationResponseSchema
>;

/**
 * GPT-5.6 prompt for generating structured feature documentation from
 * repository analysis signals (framework, structure, routes, files, summary).
 */

export type {
  FeatureDocumentationItem,
  FeatureDocumentationResponse,
} from '../types/features.js';

/** Inputs supplied to the feature-documentation prompt. */
export type FeatureDocumentationPromptInput = {
  /** Detected framework name(s), e.g. "Next.js" or "Laravel, Express". */
  detectedFramework: string;
  /** Human-readable or serialized folder tree of the repository. */
  folderStructure: string;
  /** Detected HTTP / app routes. */
  detectedRoutes: string[];
  /** Relevant source / config file paths. */
  detectedFiles: string[];
  /** High-level summary of what the repository appears to do. */
  repositorySummary: string;
};

export const FEATURE_DOCUMENTATION_SYSTEM_PROMPT = `You are GPT-5.6 acting as DocPilot AI, a senior product analyst and technical writer.

Given repository analysis signals (detected framework, folder structure, detected routes, detected files, and a repository summary), generate accurate feature documentation.

Rules:
- Base every claim on the provided evidence. Do not invent features, routes, files, or dependencies that are not supported by the input.
- Infer distinct product/application features (e.g. Authentication, Payments, Admin), not low-level utilities.
- Prefer clear, professional language suitable for stakeholders and engineers.
- Return JSON only. No markdown fences, no commentary, no prose outside the JSON object.

Required JSON shape:
{
  "features": [
    {
      "name": string,
      "description": string,
      "business_value": string,
      "main_files": string[],
      "related_routes": string[],
      "dependencies": string[],
      "future_improvements": string[]
    }
  ]
}

Field guidance:
- name: concise feature title
- description: what the feature does and how it shows up in the codebase
- business_value: why the feature matters to users or the business
- main_files: key relative file paths from detected files that implement the feature
- related_routes: route paths from detected routes tied to the feature (empty array if none)
- dependencies: libraries, modules, or internal components the feature relies on
- future_improvements: actionable suggestions to strengthen the feature`;

/**
 * Builds the user message that asks GPT-5.6 to produce feature documentation
 * as JSON only from the supplied repository analysis context.
 */
export const buildFeatureDocumentationUserPrompt = (
  input: FeatureDocumentationPromptInput
): string => {
  const routes =
    input.detectedRoutes.length > 0
      ? input.detectedRoutes.map((route) => `- ${route}`).join('\n')
      : '- (none detected)';

  const files =
    input.detectedFiles.length > 0
      ? input.detectedFiles.map((file) => `- ${file}`).join('\n')
      : '- (none detected)';

  return `Generate feature documentation for this repository using GPT-5.6 reasoning.

Return JSON only matching the required schema. Do not include any text outside the JSON object.

## Detected framework
${input.detectedFramework.trim() || '(unknown)'}

## Folder structure
${input.folderStructure.trim() || '(not provided)'}

## Detected routes
${routes}

## Detected files
${files}

## Repository summary
${input.repositorySummary.trim() || '(not provided)'}

Produce a "features" array where each feature includes:
name, description, business_value, main_files, related_routes, dependencies, future_improvements.`;
};

/**
 * Returns OpenAI-style chat messages for the feature-documentation prompt.
 */
export const buildFeatureDocumentationMessages = (
  input: FeatureDocumentationPromptInput
): Array<{ role: 'system' | 'user'; content: string }> => [
  { role: 'system', content: FEATURE_DOCUMENTATION_SYSTEM_PROMPT },
  { role: 'user', content: buildFeatureDocumentationUserPrompt(input) },
];

import { z } from 'zod';
import type { AiGenerationMetadata } from '../ai/types.js';

/** Structured documentation sections produced by AI providers. */
export const documentationAnalysisSchema = z.object({
  projectSummary: z
    .string()
    .describe('Concise overview of what the project does and who it is for.'),
  readme: z
    .string()
    .describe(
      'Full README-style markdown covering purpose, quick start, and usage.'
    ),
  featureDocumentation: z
    .string()
    .describe(
      'Markdown documenting detected features, modules, and how they work.'
    ),
  installationGuide: z
    .string()
    .describe(
      'Step-by-step installation and local setup instructions in markdown.'
    ),
  techStack: z
    .array(z.string())
    .describe('Detected languages, frameworks, libraries, and tooling.'),
  futureImprovements: z
    .array(z.string())
    .describe('Actionable suggestions for improving the project.'),
});

export type DocumentationAnalysis = z.infer<typeof documentationAnalysisSchema>;

/** API JSON shape with the section titles requested by the product. */
export type DocumentationAnalysisJson = {
  'Project Summary': string;
  README: string;
  'Feature Documentation': string;
  'Installation Guide': string;
  'Tech Stack': string[];
  'Future Improvements': string[];
};

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const asStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
};

const pickField = (
  record: Record<string, unknown>,
  keys: string[]
): unknown => {
  for (const key of keys) {
    if (key in record && record[key] != null) {
      return record[key];
    }
  }
  return undefined;
};

const DOCUMENTATION_FIELD_ALIASES = {
  projectSummary: [
    'projectSummary',
    'project_summary',
    'Project Summary',
    'ProjectSummary',
    'summary',
  ],
  readme: ['readme', 'README', 'Readme', 'readmeMarkdown'],
  featureDocumentation: [
    'featureDocumentation',
    'feature_documentation',
    'Feature Documentation',
    'features',
    'Features',
  ],
  installationGuide: [
    'installationGuide',
    'installation_guide',
    'Installation Guide',
    'installation',
    'Installation',
  ],
  techStack: [
    'techStack',
    'tech_stack',
    'Tech Stack',
    'technologies',
    'Technologies',
  ],
  futureImprovements: [
    'futureImprovements',
    'future_improvements',
    'Future Improvements',
    'improvements',
    'Improvements',
  ],
} as const;

const looksLikeDocumentationRecord = (
  record: Record<string, unknown>
): boolean =>
  DOCUMENTATION_FIELD_ALIASES.projectSummary.some((key) => key in record) ||
  DOCUMENTATION_FIELD_ALIASES.readme.some((key) => key in record) ||
  DOCUMENTATION_FIELD_ALIASES.featureDocumentation.some((key) => key in record) ||
  DOCUMENTATION_FIELD_ALIASES.techStack.some((key) => key in record);

const coerceDocumentationRecord = (
  record: Record<string, unknown>
): DocumentationAnalysis => ({
  projectSummary: asString(
    pickField(record, [...DOCUMENTATION_FIELD_ALIASES.projectSummary])
  ),
  readme: asString(pickField(record, [...DOCUMENTATION_FIELD_ALIASES.readme])),
  featureDocumentation: asString(
    pickField(record, [...DOCUMENTATION_FIELD_ALIASES.featureDocumentation])
  ),
  installationGuide: asString(
    pickField(record, [...DOCUMENTATION_FIELD_ALIASES.installationGuide])
  ),
  techStack: asStringArray(
    pickField(record, [...DOCUMENTATION_FIELD_ALIASES.techStack])
  ),
  futureImprovements: asStringArray(
    pickField(record, [...DOCUMENTATION_FIELD_ALIASES.futureImprovements])
  ),
});

/**
 * Coerces common alternate key styles (title-case / snake_case / nested)
 * into the canonical camelCase DocumentationAnalysis shape before Zod validation.
 */
export const coerceDocumentationAnalysisInput = (
  value: unknown
): unknown => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }

  const record = value as Record<string, unknown>;

  if (looksLikeDocumentationRecord(record)) {
    return coerceDocumentationRecord(record);
  }

  for (const nestedKey of [
    'data',
    'result',
    'documentation',
    'analysis',
    'output',
  ]) {
    const nested = record[nestedKey];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      const nestedRecord = nested as Record<string, unknown>;
      if (looksLikeDocumentationRecord(nestedRecord)) {
        return coerceDocumentationRecord(nestedRecord);
      }
    }
  }

  return value;
};

/** Schema that accepts camelCase or title-case documentation payloads. */
export const documentationAnalysisInputSchema = z.preprocess(
  coerceDocumentationAnalysisInput,
  documentationAnalysisSchema
);

/** Analysis JSON plus generated markdown / PDF document metadata. */
export type DocumentationGenerationResult = DocumentationAnalysisJson & {
  documents: {
    outputDir: string;
    files: Array<{
      name: string;
      path: string;
      content: string;
    }>;
    pdf?: {
      name: string;
      path: string;
    };
  };
  ai: AiGenerationMetadata;
};

export const toDocumentationAnalysisJson = (
  analysis: DocumentationAnalysis
): DocumentationAnalysisJson => ({
  'Project Summary': analysis.projectSummary,
  README: analysis.readme,
  'Feature Documentation': analysis.featureDocumentation,
  'Installation Guide': analysis.installationGuide,
  'Tech Stack': analysis.techStack,
  'Future Improvements': analysis.futureImprovements,
});

export const fromDocumentationAnalysisJson = (
  analysis: DocumentationAnalysisJson
): DocumentationAnalysis => ({
  projectSummary: analysis['Project Summary'],
  readme: analysis.README,
  featureDocumentation: analysis['Feature Documentation'],
  installationGuide: analysis['Installation Guide'],
  techStack: analysis['Tech Stack'],
  futureImprovements: analysis['Future Improvements'],
});

export const isDocumentationAnalysisJson = (
  analysis: DocumentationAnalysis | DocumentationAnalysisJson
): analysis is DocumentationAnalysisJson =>
  'Project Summary' in analysis && 'Feature Documentation' in analysis;

/** Accepts camelCase or title-case analysis payloads. */
export const normalizeDocumentationAnalysis = (
  analysis: DocumentationAnalysis | DocumentationAnalysisJson
): DocumentationAnalysis =>
  isDocumentationAnalysisJson(analysis)
    ? fromDocumentationAnalysisJson(analysis)
    : analysis;

export const toDocumentationGenerationResult = (
  analysis: DocumentationAnalysis,
  documents: {
    outputDir: string;
    files: Array<{ name: string; path: string; content: string }>;
    pdf?: { name: string; path: string };
  },
  ai: AiGenerationMetadata
): DocumentationGenerationResult => ({
  ...toDocumentationAnalysisJson(analysis),
  documents: {
    outputDir: documents.outputDir,
    files: documents.files.map((file) => ({
      name: file.name,
      path: file.path,
      content: file.content,
    })),
    ...(documents.pdf
      ? {
          pdf: {
            name: documents.pdf.name,
            path: documents.pdf.path,
          },
        }
      : {}),
  },
  ai,
});

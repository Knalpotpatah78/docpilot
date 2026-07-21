import path from 'node:path';
import fs from 'fs-extra';
import { AppError } from '../shared/errors/AppError.js';
import {
  normalizeDocumentationAnalysis,
  type DocumentationAnalysis,
  type DocumentationAnalysisJson,
} from '../types/documentation.js';

export const MARKDOWN_DOCUMENT_FILES = [
  'README.md',
  'FEATURES.md',
  'INSTALLATION.md',
  'TECH_STACK.md',
] as const;

export type MarkdownDocumentFileName = (typeof MARKDOWN_DOCUMENT_FILES)[number];

export type MarkdownDocumentContents = Record<MarkdownDocumentFileName, string>;

export type GeneratedMarkdownFile = {
  name: MarkdownDocumentFileName;
  path: string;
  content: string;
};

export type GeneratedMarkdownDocuments = {
  outputDir: string;
  files: GeneratedMarkdownFile[];
};

const ensureTrailingNewline = (content: string): string =>
  content.endsWith('\n') ? content : `${content}\n`;

/**
 * Formats the tech stack string array as a markdown document.
 */
export const formatTechStackMarkdown = (techStack: string[]): string => {
  const items =
    techStack.length > 0
      ? techStack.map((item) => `- ${item.trim()}`).join('\n')
      : '- No technologies detected.';

  return ensureTrailingNewline(`# Tech Stack\n\n${items}`);
};

/**
 * Maps structured AI documentation analysis into the four markdown files.
 */
export const buildMarkdownDocumentsFromAnalysis = (
  analysis: DocumentationAnalysis | DocumentationAnalysisJson
): MarkdownDocumentContents => {
  const normalized = normalizeDocumentationAnalysis(analysis);

  return {
    'README.md': ensureTrailingNewline(normalized.readme.trim()),
    'FEATURES.md': ensureTrailingNewline(
      normalized.featureDocumentation.trim()
    ),
    'INSTALLATION.md': ensureTrailingNewline(
      normalized.installationGuide.trim()
    ),
    'TECH_STACK.md': formatTechStackMarkdown(normalized.techStack),
  };
};

/**
 * Writes README.md, FEATURES.md, INSTALLATION.md, and TECH_STACK.md
 * from an AI documentation analysis response.
 */
export const writeMarkdownDocumentsFromAnalysis = async (
  outputDir: string,
  analysis: DocumentationAnalysis | DocumentationAnalysisJson
): Promise<GeneratedMarkdownDocuments> => {
  if (!outputDir?.trim()) {
    throw new AppError(
      'Output directory is required for markdown generation.',
      500
    );
  }

  const resolvedDir = path.resolve(outputDir);
  await fs.ensureDir(resolvedDir);

  const contents = buildMarkdownDocumentsFromAnalysis(analysis);
  const files: GeneratedMarkdownFile[] = [];

  await Promise.all(
    MARKDOWN_DOCUMENT_FILES.map(async (name) => {
      const filePath = path.join(resolvedDir, name);
      const content = contents[name];
      await fs.writeFile(filePath, content, 'utf8');
      files.push({ name, path: filePath, content });
    })
  );

  files.sort(
    (a, b) =>
      MARKDOWN_DOCUMENT_FILES.indexOf(a.name) -
      MARKDOWN_DOCUMENT_FILES.indexOf(b.name)
  );

  return { outputDir: resolvedDir, files };
};

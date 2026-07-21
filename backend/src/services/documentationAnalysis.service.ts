import path from 'node:path';
import { getAIProviderService } from '../ai/index.js';
import { aiLogger } from '../ai/logger.js';
import { paths } from '../config/paths.js';
import type { AiGenerationMetadata } from '../ai/types.js';
import { AppError } from '../shared/errors/AppError.js';
import {
  toDocumentationGenerationResult,
  type DocumentationAnalysis,
  type DocumentationGenerationResult,
} from '../types/documentation.js';
import { writeMarkdownDocumentsFromAnalysis } from './markdownGeneration.service.js';
import { buildOfflineDocumentationAnalysis } from './offlineDocumentation.service.js';
import { writeDocumentationPdfFromAnalysis } from './pdfExport.service.js';
import { scanRepository } from './repositoryScanner.service.js';

export type DocumentationAnalysisResult = {
  analysis: DocumentationAnalysis;
  metadata: AiGenerationMetadata;
};

/**
 * Calls the configured AI provider (with automatic fallback) and returns
 * structured documentation JSON. If every provider fails, builds documentation
 * from repository scan signals so analyze still completes.
 */
export const generateDocumentationFromScan = async (
  rootPath: string,
  scan: Awaited<ReturnType<typeof scanRepository>>
): Promise<DocumentationAnalysisResult> => {
  try {
    const { data, metadata } = await getAIProviderService().analyzeProject({
      rootPath,
      scan,
    });

    return { analysis: data, metadata };
  } catch (error) {
    const reason =
      error instanceof AppError
        ? error.message
        : error instanceof Error
          ? error.message
          : 'Unknown AI failure';

    aiLogger.warn(
      `AI documentation failed; using offline scan fallback. ${reason}`
    );

    const offline = await buildOfflineDocumentationAnalysis(scan);
    return {
      analysis: offline.analysis,
      metadata: {
        ...offline.metadata,
        messages: [
          ...offline.metadata.messages,
          reason.length > 280 ? `${reason.slice(0, 277)}...` : reason,
        ],
      },
    };
  }
};

/**
 * Scans a repository directory, generates structured documentation, and writes
 * README.md, FEATURES.md, INSTALLATION.md, TECH_STACK.md, and documentation.pdf.
 */
export const analyzeRepositoryDocumentation = async (
  rootPath: string,
  options?: { outputId?: string }
): Promise<DocumentationGenerationResult> => {
  const scan = await scanRepository(rootPath);
  const { analysis, metadata } = await generateDocumentationFromScan(
    rootPath,
    scan
  );

  const outputId = options?.outputId?.trim() || path.basename(rootPath);
  const outputDir = path.join(paths.generatedDir, outputId);

  const [documents, pdf] = await Promise.all([
    writeMarkdownDocumentsFromAnalysis(outputDir, analysis),
    writeDocumentationPdfFromAnalysis(outputDir, analysis),
  ]);

  return toDocumentationGenerationResult(
    analysis,
    { ...documents, pdf },
    metadata
  );
};

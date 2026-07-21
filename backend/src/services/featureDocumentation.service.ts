import {
  FEATURE_DOCUMENTATION_SYSTEM_PROMPT,
  buildFeatureDocumentationUserPrompt,
  type FeatureDocumentationPromptInput,
} from '../prompts/feature-documentation.js';
import { getAIProviderService } from '../ai/index.js';
import type { AiGenerationMetadata } from '../ai/types.js';
import { SCAN_IGNORE_PATTERNS } from '../shared/constants/scanIgnore.js';
import { AppError } from '../shared/errors/AppError.js';
import { findFiles } from '../shared/fs/glob.js';
import { toPosixRelative, uniqueSorted } from '../shared/path/posix.js';
import {
  type DetectedFeature,
  type FeatureDocumentationResponse,
} from '../types/features.js';
import type { RepositoryScanResult } from '../types/scan.js';
import { scanFeatures } from './featureScanner.service.js';

const MAX_TREE_ENTRIES = 200;
const MAX_DETECTED_FILES = 150;
const MAX_DETECTED_ROUTES = 100;

const buildFileTree = async (rootPath: string): Promise<string[]> => {
  const files = await findFiles('**/*', {
    cwd: rootPath,
    absolute: true,
    ignore: SCAN_IGNORE_PATTERNS,
    deep: 6,
  });

  return files
    .slice(0, MAX_TREE_ENTRIES)
    .map((file) => toPosixRelative(rootPath, file))
    .sort((a, b) => a.localeCompare(b));
};

const buildRepositorySummary = (scan: RepositoryScanResult): string => {
  const parts: string[] = [];

  if (scan.packageJson?.name) {
    parts.push(`Package: ${scan.packageJson.name}`);
  } else if (scan.composerJson?.name) {
    parts.push(`Composer package: ${scan.composerJson.name}`);
  }

  if (scan.frameworks.length > 0) {
    parts.push(
      `Frameworks: ${scan.frameworks
        .map((framework) => `${framework.name} (${framework.confidence.toFixed(2)})`)
        .join(', ')}`
    );
  }

  if (scan.languages.length > 0) {
    parts.push(`Languages: ${scan.languages.join(', ')}`);
  }

  if (scan.packageManagers.length > 0) {
    parts.push(`Package managers: ${scan.packageManagers.join(', ')}`);
  }

  const markers = [
    scan.hasPackageJson ? 'package.json' : null,
    scan.hasComposerJson ? 'composer.json' : null,
    scan.hasDockerfile ? 'Dockerfile' : null,
    scan.hasReadme ? 'README' : null,
  ].filter((marker): marker is string => marker !== null);

  if (markers.length > 0) {
    parts.push(`Key artifacts: ${markers.join(', ')}`);
  }

  if (scan.environmentFiles.length > 0) {
    parts.push(`Environment files: ${scan.environmentFiles.join(', ')}`);
  }

  return parts.join('. ') || 'Repository scan completed with limited metadata.';
};

const collectRoutesAndFiles = (
  features: DetectedFeature[]
): { routes: string[]; files: string[] } => {
  const routes = uniqueSorted(features.flatMap((feature) => feature.routes)).slice(
    0,
    MAX_DETECTED_ROUTES
  );
  const files = uniqueSorted(features.flatMap((feature) => feature.files)).slice(
    0,
    MAX_DETECTED_FILES
  );

  return { routes, files };
};

/**
 * Maps a repository scan result into the structured prompt input expected by
 * the feature-documentation system prompt.
 */
export const buildFeatureDocumentationPromptInput = async (
  scan: RepositoryScanResult
): Promise<FeatureDocumentationPromptInput> => {
  const [fileTree, detectedFeatures] = await Promise.all([
    buildFileTree(scan.rootPath),
    scanFeatures(scan.rootPath),
  ]);

  const { routes, files } = collectRoutesAndFiles(detectedFeatures);

  return {
    detectedFramework:
      scan.frameworks.map((framework) => framework.name).join(', ') ||
      '(unknown)',
    folderStructure:
      fileTree.length > 0 ? fileTree.join('\n') : '(not provided)',
    detectedRoutes: routes,
    detectedFiles: files.length > 0 ? files : fileTree.slice(0, MAX_DETECTED_FILES),
    repositorySummary: buildRepositorySummary(scan),
  };
};

export type FeatureDocumentationGenerationResult = {
  response: FeatureDocumentationResponse;
  metadata: AiGenerationMetadata;
};

/**
 * Receives a repository scan result, calls the configured AI provider with
 * automatic fallback, validates the JSON payload, and returns structured
 * feature documentation.
 */
export const generateFeatureDocumentationFromScan = async (
  scan: RepositoryScanResult
): Promise<FeatureDocumentationGenerationResult> => {
  if (!scan?.rootPath?.trim()) {
    throw new AppError('Repository scan result with rootPath is required.', 400);
  }

  const promptInput = await buildFeatureDocumentationPromptInput(scan);
  const { data, metadata } = await getAIProviderService().generateFeatureDocumentation(
    promptInput
  );

  return { response: data, metadata };
};

/** @internal Re-exported for tests and documentation. */
export {
  FEATURE_DOCUMENTATION_SYSTEM_PROMPT,
  buildFeatureDocumentationUserPrompt,
};

import path from 'node:path';
import fs from 'fs-extra';
import { env } from '../../config/env.js';
import { SCAN_IGNORE_PATTERNS } from '../../shared/constants/scanIgnore.js';
import { findFiles } from '../../shared/fs/glob.js';
import { toPosixRelative } from '../../shared/path/posix.js';
import type { RepositoryScanResult } from '../../types/scan.js';

const MAX_README_CHARS = 12_000;
const MAX_TREE_ENTRIES = 200;
/** Cloud providers can handle larger contexts; local Ollama stays smaller for speed. */
const MAX_CONTEXT_CHARS = env.aiProvider === 'ollama' ? 24_000 : 80_000;

const readTextSafe = async (
  absolutePath: string,
  maxChars: number
): Promise<string | null> => {
  try {
    const content = await fs.readFile(absolutePath, 'utf8');
    if (!content.trim()) {
      return null;
    }

    return content.length > maxChars
      ? `${content.slice(0, maxChars)}\n\n…[truncated]`
      : content;
  } catch {
    return null;
  }
};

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

const collectReadmeExcerpts = async (
  rootPath: string,
  readmePaths: string[]
): Promise<Array<{ path: string; content: string }>> => {
  const excerpts = await Promise.all(
    readmePaths.slice(0, 3).map(async (relativePath) => {
      const content = await readTextSafe(
        path.join(rootPath, relativePath),
        MAX_README_CHARS
      );
      return content ? { path: relativePath, content } : null;
    })
  );

  return excerpts.filter(
    (excerpt): excerpt is { path: string; content: string } => excerpt !== null
  );
};

/**
 * Builds the JSON analysis context sent to documentation AI providers.
 */
export const buildProjectAnalysisContext = async (
  rootPath: string,
  scan: RepositoryScanResult
): Promise<string> => {
  const [fileTree, readmeExcerpts] = await Promise.all([
    buildFileTree(rootPath),
    collectReadmeExcerpts(rootPath, scan.readmePaths),
  ]);

  const payload = {
    repositoryScan: {
      frameworks: scan.frameworks,
      languages: scan.languages,
      packageManagers: scan.packageManagers,
      hasPackageJson: scan.hasPackageJson,
      hasComposerJson: scan.hasComposerJson,
      hasDockerfile: scan.hasDockerfile,
      hasReadme: scan.hasReadme,
      packageJson: scan.packageJson,
      composerJson: scan.composerJson,
      dockerfilePaths: scan.dockerfilePaths,
      readmePaths: scan.readmePaths,
      environmentFiles: scan.environmentFiles,
    },
    fileTree,
    readmeExcerpts,
  };

  const serialized = JSON.stringify(payload, null, 2);
  return serialized.length > MAX_CONTEXT_CHARS
    ? `${serialized.slice(0, MAX_CONTEXT_CHARS)}\n…[truncated]`
    : serialized;
};

/**
 * Resolves analysis context from input, building it when not precomputed.
 */
export const resolveAnalysisContext = async (input: {
  rootPath: string;
  scan: RepositoryScanResult;
  analysisContext?: string;
}): Promise<string> =>
  input.analysisContext?.trim()
    ? input.analysisContext
    : buildProjectAnalysisContext(input.rootPath, input.scan);

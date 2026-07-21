import path from 'node:path';
import fs from 'fs-extra';
import { paths } from '../config/paths.js';
import { AppError } from '../shared/errors/AppError.js';
import { assertSafeArtifactId, isPathInside } from '../shared/path/pathSafety.js';
import { PDF_DOCUMENT_FILE_NAME } from './pdfExport.service.js';

const README_DOCUMENT_FILE_NAME = 'README.md' as const;

export { README_DOCUMENT_FILE_NAME };

const resolveGeneratedFilePath = async (
  outputId: string,
  fileName: string,
  notFoundMessage: string
): Promise<string> => {
  assertSafeArtifactId(outputId, 'uploadId');

  const filePath = path.join(paths.generatedDir, outputId, fileName);
  const exists = await fs.pathExists(filePath);

  if (!exists) {
    throw new AppError(notFoundMessage, 404);
  }

  return filePath;
};

export const resolveGeneratedReadmePath = async (
  outputId: string
): Promise<string> =>
  resolveGeneratedFilePath(
    outputId,
    README_DOCUMENT_FILE_NAME,
    'README.md not found. Run analyze first.'
  );

export const resolveGeneratedPdfPath = async (
  outputId: string
): Promise<string> =>
  resolveGeneratedFilePath(
    outputId,
    PDF_DOCUMENT_FILE_NAME,
    'Documentation PDF not found. Run analyze first.'
  );

/**
 * Deletes a generated download artifact. Only paths under the configured
 * generated directory are removed.
 */
export const cleanupGeneratedFile = async (filePath: string): Promise<void> => {
  if (!filePath?.trim()) {
    return;
  }

  const resolved = path.resolve(filePath);
  const generatedRoot = path.resolve(paths.generatedDir);

  if (resolved === generatedRoot || !isPathInside(generatedRoot, resolved)) {
    throw new AppError(
      'Refusing to delete a path outside the generated directory.',
      500
    );
  }

  await fs.remove(resolved);

  const outputDir = path.dirname(resolved);
  if (outputDir === generatedRoot || !isPathInside(generatedRoot, outputDir)) {
    return;
  }

  const remaining = await fs.readdir(outputDir);
  if (remaining.length === 0) {
    await fs.remove(outputDir);
  }
};

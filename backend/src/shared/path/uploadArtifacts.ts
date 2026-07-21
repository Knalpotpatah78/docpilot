import path from 'node:path';
import fs from 'fs-extra';
import { paths } from '../../config/paths.js';
import { AppError } from '../errors/AppError.js';
import { assertSafeArtifactId } from './pathSafety.js';

/**
 * Resolves an uploaded ZIP path under the configured uploads directory.
 */
export const resolveUploadZipPath = async (uploadId: string): Promise<string> => {
  assertSafeArtifactId(uploadId, 'uploadId');

  const zipPath = path.join(paths.uploadDir, `${uploadId}.zip`);
  const exists = await fs.pathExists(zipPath);

  if (!exists) {
    throw new AppError('Upload not found. Upload a ZIP first.', 404);
  }

  return zipPath;
};

import path from 'node:path';
import { AppError } from '../errors/AppError.js';

/**
 * Returns true when `child` resolves to a path at or under `parent`.
 */
export const isPathInside = (parent: string, child: string): boolean => {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return (
    relative === '' ||
    (!relative.startsWith('..') && !path.isAbsolute(relative))
  );
};

/**
 * Ensures an artifact id (uploadId / outputId) cannot escape directory joins.
 */
export const assertSafeArtifactId = (
  id: string,
  fieldName = 'uploadId'
): void => {
  if (!id?.trim()) {
    throw new AppError(`${fieldName} is required.`, 400);
  }

  if (id.includes('..') || id.includes('/') || id.includes('\\')) {
    throw new AppError(`Invalid ${fieldName}.`, 400);
  }
};

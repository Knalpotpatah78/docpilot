import { randomUUID } from 'node:crypto';
import { setImmediate as yieldEventLoop } from 'node:timers/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
import type { IZipEntry } from 'adm-zip';
import fs from 'fs-extra';
import { paths } from '../config/paths.js';
import { AppError } from '../shared/errors/AppError.js';
import { isPathInside } from '../shared/path/pathSafety.js';

export type ZipExtractionResult = {
  /** Absolute path to the temporary extraction directory */
  extractDir: string;
  /** Number of files extracted (directories excluded) */
  fileCount: number;
};

const assertValidZipPath = async (zipFilePath: string): Promise<void> => {
  if (!zipFilePath?.trim()) {
    throw new AppError('ZIP file path is required.', 400);
  }

  const exists = await fs.pathExists(zipFilePath);
  if (!exists) {
    throw new AppError('ZIP file not found.', 400);
  }

  const stats = await fs.stat(zipFilePath);
  if (!stats.isFile()) {
    throw new AppError('The provided path is not a ZIP file.', 400);
  }

  if (stats.size === 0) {
    throw new AppError('ZIP file is empty.', 400);
  }

  if (path.extname(zipFilePath).toLowerCase() !== '.zip') {
    throw new AppError('Only .zip archives are supported.', 400);
  }
};

const assertSafeEntry = (extractDir: string, entry: IZipEntry): void => {
  const entryName = entry.entryName;

  if (!entryName || entryName.includes('\0')) {
    throw new AppError('ZIP archive contains an invalid entry name.', 400);
  }

  const normalized = path.normalize(entryName);

  if (
    path.isAbsolute(normalized) ||
    normalized.startsWith(`..${path.sep}`) ||
    normalized === '..' ||
    normalized.includes(`${path.sep}..${path.sep}`) ||
    normalized.endsWith(`${path.sep}..`)
  ) {
    throw new AppError(
      `ZIP archive contains an unsafe path entry: "${entryName}"`,
      400
    );
  }

  const targetPath = path.resolve(extractDir, normalized);
  if (!isPathInside(extractDir, targetPath)) {
    throw new AppError(
      `ZIP archive contains an unsafe path entry: "${entryName}"`,
      400
    );
  }
};

const toInvalidZipError = (error: unknown, fallback: string): AppError => {
  if (error instanceof AppError) {
    return error;
  }

  const detail = error instanceof Error ? error.message : fallback;
  return new AppError(`Invalid ZIP archive: ${detail}`, 400);
};

/**
 * Extracts an uploaded ZIP into a unique temporary folder, preserving the
 * original folder structure.
 */
export const extractUploadedZip = async (
  zipFilePath: string
): Promise<ZipExtractionResult> => {
  await assertValidZipPath(zipFilePath);

  const extractDir = path.join(paths.tempDir, `extract-${randomUUID()}`);
  await fs.ensureDir(extractDir);

  let zip: AdmZip;

  try {
    // Async read + event-loop yield reduces event-loop starvation vs sync AdmZip(path).
    const buffer = await fs.readFile(zipFilePath);
    await yieldEventLoop();
    zip = new AdmZip(buffer);
  } catch (error) {
    await fs.remove(extractDir).catch(() => undefined);
    throw toInvalidZipError(error, 'unable to read archive');
  }

  const entries = zip.getEntries();

  if (entries.length === 0) {
    await fs.remove(extractDir).catch(() => undefined);
    throw new AppError('ZIP archive is empty.', 400);
  }

  try {
    for (const entry of entries) {
      assertSafeEntry(extractDir, entry);
    }

    await yieldEventLoop();
    // Preserves nested folders from the archive
    zip.extractAllTo(extractDir, true);
  } catch (error) {
    await fs.remove(extractDir).catch(() => undefined);
    throw toInvalidZipError(error, 'extraction failed');
  }

  const fileCount = entries.filter((entry) => !entry.isDirectory).length;

  if (fileCount === 0) {
    await fs.remove(extractDir).catch(() => undefined);
    throw new AppError('ZIP archive contains no files.', 400);
  }

  return { extractDir, fileCount };
};

/**
 * Deletes a temporary extraction directory created by this service.
 * Only paths under the configured temp directory are removed.
 */
export const cleanupTempExtraction = async (
  extractDir: string
): Promise<void> => {
  if (!extractDir?.trim()) {
    return;
  }

  const resolved = path.resolve(extractDir);
  const tempRoot = path.resolve(paths.tempDir);

  if (resolved === tempRoot || !isPathInside(tempRoot, resolved)) {
    throw new AppError(
      'Refusing to delete a path outside the temporary directory.',
      500
    );
  }

  await fs.remove(resolved);
};

/**
 * Extracts a ZIP, runs a processor, then always deletes the temporary
 * extraction folder — even if processing throws.
 */
export const withExtractedZip = async <T>(
  zipFilePath: string,
  processFn: (result: ZipExtractionResult) => Promise<T>
): Promise<T> => {
  const result = await extractUploadedZip(zipFilePath);

  try {
    return await processFn(result);
  } finally {
    await cleanupTempExtraction(result.extractDir);
  }
};

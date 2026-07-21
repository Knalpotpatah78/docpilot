import fs from 'fs-extra';

/**
 * Reads JSON from disk, returning null on missing/invalid files.
 */
export const readJsonSafe = async <T>(filePath: string): Promise<T | null> => {
  try {
    return (await fs.readJson(filePath)) as T;
  } catch {
    return null;
  }
};

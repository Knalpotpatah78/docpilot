import fs from 'fs-extra';
import { env } from './env.js';

export const paths = {
  uploadDir: env.uploadDir,
  tempDir: env.tempDir,
  generatedDir: env.generatedDir,
} as const;

export const ensureAppDirectories = async (): Promise<void> => {
  await Promise.all([
    fs.ensureDir(paths.uploadDir),
    fs.ensureDir(paths.tempDir),
    fs.ensureDir(paths.generatedDir),
  ]);
};

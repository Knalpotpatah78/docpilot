import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import AdmZip from 'adm-zip';
import fs from 'fs-extra';

export const createTempDir = async (prefix = 'docpilot-fixture-'): Promise<string> => {
  const dir = path.join(os.tmpdir(), `${prefix}${randomUUID()}`);
  await fs.ensureDir(dir);
  return dir;
};

export const writeJson = async (
  filePath: string,
  data: unknown
): Promise<void> => {
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeJson(filePath, data, { spaces: 2 });
};

export const writeText = async (
  filePath: string,
  content: string
): Promise<void> => {
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, 'utf8');
};

export const createZipFromEntries = async (
  zipPath: string,
  entries: Array<{ name: string; content: string | Buffer }>
): Promise<void> => {
  const zip = new AdmZip();
  for (const entry of entries) {
    zip.addFile(entry.name, Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content));
  }
  await fs.ensureDir(path.dirname(zipPath));
  zip.writeZip(zipPath);
};

export const cleanupDir = async (dir: string): Promise<void> => {
  await fs.remove(dir).catch(() => undefined);
};

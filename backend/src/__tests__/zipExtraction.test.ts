import path from 'node:path';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import AdmZip from 'adm-zip';
import fs from 'fs-extra';
import { paths } from '../config/paths.js';
import { ensureAppDirectories } from '../config/paths.js';
import {
  cleanupTempExtraction,
  extractUploadedZip,
  withExtractedZip,
} from '../services/zipExtraction.service.js';
import { AppError } from '../shared/errors/AppError.js';
import {
  cleanupDir,
  createTempDir,
  createZipFromEntries,
} from './helpers.js';

describe('zipExtraction.service', () => {
  let fixtureDir: string;

  beforeAll(async () => {
    await ensureAppDirectories();
  });

  beforeEach(async () => {
    fixtureDir = await createTempDir('zip-fixture-');
  });

  afterEach(async () => {
    await cleanupDir(fixtureDir);
  });

  describe('extractUploadedZip', () => {
    it('extracts a valid ZIP and reports file count', async () => {
      const zipPath = path.join(fixtureDir, 'valid.zip');
      await createZipFromEntries(zipPath, [
        { name: 'README.md', content: '# Hello\n' },
        { name: 'src/app.ts', content: 'export {};\n' },
      ]);

      const result = await extractUploadedZip(zipPath);

      try {
        expect(result.fileCount).toBe(2);
        expect(result.extractDir).toContain(paths.tempDir);
        expect(await fs.pathExists(path.join(result.extractDir, 'README.md'))).toBe(
          true
        );
        expect(
          await fs.pathExists(path.join(result.extractDir, 'src', 'app.ts'))
        ).toBe(true);
      } finally {
        await cleanupTempExtraction(result.extractDir);
      }
    });

    it('rejects a missing ZIP path', async () => {
      await expect(
        extractUploadedZip(path.join(fixtureDir, 'missing.zip'))
      ).rejects.toMatchObject({
        message: 'ZIP file not found.',
        statusCode: 400,
      });
    });

    it('rejects an empty path', async () => {
      await expect(extractUploadedZip('')).rejects.toBeInstanceOf(AppError);
      await expect(extractUploadedZip('')).rejects.toThrow(
        /ZIP file path is required/
      );
    });

    it('rejects a non-.zip file', async () => {
      const txtPath = path.join(fixtureDir, 'notes.txt');
      await fs.writeFile(txtPath, 'hello', 'utf8');

      await expect(extractUploadedZip(txtPath)).rejects.toThrow(
        /Only \.zip archives are supported/
      );
    });

    it('rejects a zero-byte ZIP', async () => {
      const zipPath = path.join(fixtureDir, 'empty.zip');
      await fs.writeFile(zipPath, Buffer.alloc(0));

      await expect(extractUploadedZip(zipPath)).rejects.toThrow(
        /ZIP file is empty/
      );
    });

    it('rejects ZIP entries with path traversal', async () => {
      const zipPath = path.join(fixtureDir, 'slip.zip');
      const zip = new AdmZip();
      zip.addFile('placeholder.txt', Buffer.from('pwned'));
      const entry = zip.getEntries()[0];
      if (!entry) {
        throw new Error('Expected ZIP entry');
      }
      // AdmZip sanitizes traversal on addFile; rewrite the stored name.
      entry.entryName = '../evil.txt';
      zip.writeZip(zipPath);

      await expect(extractUploadedZip(zipPath)).rejects.toThrow(
        /unsafe path entry/
      );
    });

    it('rejects archives that only contain directories', async () => {
      const zipPath = path.join(fixtureDir, 'dirs-only.zip');
      const zip = new AdmZip();
      zip.addFile('empty-dir/', Buffer.alloc(0));
      zip.writeZip(zipPath);

      await expect(extractUploadedZip(zipPath)).rejects.toThrow(
        /contains no files/
      );
    });
  });

  describe('cleanupTempExtraction', () => {
    it('removes extraction directories under temp', async () => {
      const extractDir = path.join(paths.tempDir, `extract-cleanup-test`);
      await fs.ensureDir(extractDir);
      await fs.writeFile(path.join(extractDir, 'a.txt'), 'x');

      await cleanupTempExtraction(extractDir);

      expect(await fs.pathExists(extractDir)).toBe(false);
    });

    it('refuses to delete paths outside temp', async () => {
      await expect(cleanupTempExtraction(fixtureDir)).rejects.toMatchObject({
        statusCode: 500,
        message: expect.stringMatching(/outside the temporary directory/),
      });
    });
  });

  describe('withExtractedZip', () => {
    it('runs the processor and cleans up afterwards', async () => {
      const zipPath = path.join(fixtureDir, 'wrap.zip');
      await createZipFromEntries(zipPath, [
        { name: 'file.txt', content: 'data' },
      ]);

      let seenExtractDir = '';

      const value = await withExtractedZip(zipPath, async (result) => {
        seenExtractDir = result.extractDir;
        expect(await fs.pathExists(result.extractDir)).toBe(true);
        return result.fileCount;
      });

      expect(value).toBe(1);
      expect(await fs.pathExists(seenExtractDir)).toBe(false);
    });

    it('cleans up even when the processor throws', async () => {
      const zipPath = path.join(fixtureDir, 'fail.zip');
      await createZipFromEntries(zipPath, [
        { name: 'file.txt', content: 'data' },
      ]);

      let seenExtractDir = '';

      await expect(
        withExtractedZip(zipPath, async (result) => {
          seenExtractDir = result.extractDir;
          throw new Error('processor failed');
        })
      ).rejects.toThrow('processor failed');

      expect(await fs.pathExists(seenExtractDir)).toBe(false);
    });
  });
});

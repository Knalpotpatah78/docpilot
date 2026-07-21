import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import request from 'supertest';
import fs from 'fs-extra';
import app from '../app.js';
import { ensureAppDirectories } from '../config/paths.js';
import { paths } from '../config/paths.js';
import {
  cleanupDir,
  createTempDir,
  createZipFromEntries,
} from './helpers.js';

describe('POST /api/upload', () => {
  let fixtureDir: string;
  let zipPath: string;

  beforeAll(async () => {
    await ensureAppDirectories();
  });

  beforeEach(async () => {
    fixtureDir = await createTempDir('upload-fixture-');
    zipPath = path.join(fixtureDir, 'sample.zip');
    await createZipFromEntries(zipPath, [
      { name: 'README.md', content: '# Sample\n' },
      { name: 'src/index.js', content: 'console.log("hi");\n' },
    ]);
  });

  afterEach(async () => {
    await cleanupDir(fixtureDir);
  });

  afterAll(async () => {
    await cleanupDir(paths.uploadDir);
  });

  it('accepts a ZIP file and returns upload metadata', async () => {
    const response = await request(app)
      .post('/api/upload')
      .attach('file', zipPath);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('File uploaded successfully');
    expect(response.body.data).toEqual(
      expect.objectContaining({
        uploadId: expect.any(String),
        originalName: 'sample.zip',
        filename: expect.stringMatching(/\.zip$/),
        size: expect.any(Number),
        source: 'zip',
      })
    );

    const storedPath = path.join(paths.uploadDir, response.body.data.filename);
    expect(await fs.pathExists(storedPath)).toBe(true);
    await fs.remove(storedPath);
  });

  it('rejects non-ZIP uploads', async () => {
    const textPath = path.join(fixtureDir, 'notes.txt');
    await fs.writeFile(textPath, 'not a zip', 'utf8');

    const response = await request(app)
      .post('/api/upload')
      .attach('file', textPath);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/Only ZIP files are allowed/i);
  });

  it('rejects requests without a file or repository URL', async () => {
    const response = await request(app).post('/api/upload');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(
      /Provide a ZIP file or a GitHub repository URL/i
    );
  });

  it('rejects invalid GitHub repository URLs', async () => {
    const response = await request(app)
      .post('/api/upload')
      .field('repositoryUrl', 'https://gitlab.com/owner/repo');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/valid GitHub repository URL/i);
  });
});

describe('parseGithubRepositoryUrl', () => {
  it('parses owner and repo from a GitHub URL', async () => {
    const { parseGithubRepositoryUrl } = await import(
      '../services/githubRepository.service.js'
    );

    expect(parseGithubRepositoryUrl('https://github.com/vercel/next.js')).toEqual({
      owner: 'vercel',
      repo: 'next.js',
    });
    expect(
      parseGithubRepositoryUrl('https://github.com/owner/repo.git/')
    ).toEqual({
      owner: 'owner',
      repo: 'repo',
    });
  });

  it('throws for invalid URLs', async () => {
    const { parseGithubRepositoryUrl } = await import(
      '../services/githubRepository.service.js'
    );
    const { AppError } = await import('../shared/errors/AppError.js');

    expect(() => parseGithubRepositoryUrl('not-a-url')).toThrow(AppError);
  });
});

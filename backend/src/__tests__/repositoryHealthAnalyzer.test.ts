import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import fs from 'fs-extra';
import { analyzeRepositoryHealth } from '../services/repositoryHealthAnalyzer.service.js';
import { AppError } from '../shared/errors/AppError.js';
import {
  cleanupDir,
  createTempDir,
  writeJson,
  writeText,
} from './helpers.js';

describe('analyzeRepositoryHealth', () => {
  let root: string;

  beforeEach(async () => {
    root = await createTempDir('health-fixture-');
  });

  afterEach(async () => {
    await cleanupDir(root);
  });

  it('requires a non-empty path', async () => {
    await expect(analyzeRepositoryHealth('')).rejects.toBeInstanceOf(AppError);
    await expect(analyzeRepositoryHealth('')).rejects.toThrow(
      /Repository path is required/
    );
  });

  it('returns 404 when the path does not exist', async () => {
    await expect(
      analyzeRepositoryHealth(path.join(root, 'missing'))
    ).rejects.toMatchObject({
      statusCode: 404,
      message: 'Repository path not found.',
    });
  });

  it('rejects file paths that are not directories', async () => {
    const filePath = path.join(root, 'file.txt');
    await fs.writeFile(filePath, 'x');

    await expect(analyzeRepositoryHealth(filePath)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Repository path must be a directory.',
    });
  });

  it('scores a well-configured repository at 100', async () => {
    await writeText(path.join(root, 'README.md'), '# Demo');
    await writeText(path.join(root, 'LICENSE'), 'MIT');
    await writeText(path.join(root, '.gitignore'), 'node_modules/');
    await writeText(path.join(root, '.env.example'), 'API_KEY=');
    await writeText(path.join(root, 'Dockerfile'), 'FROM node:20');
    await writeText(path.join(root, 'docker-compose.yml'), 'services: {}');
    await writeText(
      path.join(root, '.github', 'workflows', 'ci.yml'),
      'name: CI'
    );
    await writeText(path.join(root, 'src', 'app.test.ts'), 'test("x", () => {})');
    await writeText(path.join(root, 'docs', 'guide.md'), '# Guide');
    await writeText(path.join(root, 'eslint.config.js'), 'export default []');
    await writeJson(path.join(root, 'package.json'), {
      name: 'demo',
      scripts: { test: 'jest' },
    });

    const result = await analyzeRepositoryHealth(root);

    expect(result.score).toBe(100);
    expect(result.maxScore).toBe(100);
    expect(result.grade).toBe('A');
    expect(result.summary.passed).toBe(10);
    expect(result.summary.missing).toEqual([]);
    expect(result.checks.readme.passed).toBe(true);
    expect(result.checks.license.passed).toBe(true);
    expect(result.checks.gitignore.passed).toBe(true);
    expect(result.checks.envExample.passed).toBe(true);
    expect(result.checks.dockerfile.passed).toBe(true);
    expect(result.checks.dockerCompose.passed).toBe(true);
    expect(result.checks.githubActions.passed).toBe(true);
    expect(result.checks.tests.passed).toBe(true);
    expect(result.checks.documentation.passed).toBe(true);
    expect(result.checks.lint.passed).toBe(true);
  });

  it('returns a low score for an empty repository', async () => {
    const result = await analyzeRepositoryHealth(root);

    expect(result.score).toBe(0);
    expect(result.grade).toBe('F');
    expect(result.summary.passed).toBe(0);
    expect(result.summary.missing).toHaveLength(10);
  });

  it('gives partial README credit when README is not at the root', async () => {
    await writeText(path.join(root, 'packages', 'app', 'README.md'), '# Nested');

    const result = await analyzeRepositoryHealth(root);

    expect(result.checks.readme.passed).toBe(true);
    expect(result.checks.readme.score).toBe(7);
    expect(result.score).toBe(7);
  });
});

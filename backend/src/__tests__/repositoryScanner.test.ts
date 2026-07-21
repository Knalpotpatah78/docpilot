import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import fs from 'fs-extra';
import { scanRepository } from '../services/repositoryScanner.service.js';
import { AppError } from '../shared/errors/AppError.js';
import {
  cleanupDir,
  createTempDir,
  writeJson,
  writeText,
} from './helpers.js';

describe('scanRepository', () => {
  let root: string;

  beforeEach(async () => {
    root = await createTempDir('scan-fixture-');
  });

  afterEach(async () => {
    await cleanupDir(root);
  });

  it('requires a non-empty path', async () => {
    await expect(scanRepository('')).rejects.toBeInstanceOf(AppError);
    await expect(scanRepository('')).rejects.toThrow(/Repository path is required/);
  });

  it('returns 404 when the path does not exist', async () => {
    await expect(
      scanRepository(path.join(root, 'does-not-exist'))
    ).rejects.toMatchObject({
      statusCode: 404,
      message: 'Repository path not found.',
    });
  });

  it('rejects file paths that are not directories', async () => {
    const filePath = path.join(root, 'file.txt');
    await fs.writeFile(filePath, 'x');

    await expect(scanRepository(filePath)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Repository path must be a directory.',
    });
  });

  it('scans a Node/Next.js style repository', async () => {
    await writeJson(path.join(root, 'package.json'), {
      name: 'demo-app',
      version: '1.2.3',
      dependencies: {
        next: '14.0.0',
        react: '18.2.0',
      },
      devDependencies: {
        typescript: '5.0.0',
      },
    });
    await writeText(path.join(root, 'package-lock.json'), '{}\n');
    await writeText(path.join(root, 'next.config.mjs'), 'export default {};\n');
    await writeText(path.join(root, 'README.md'), '# Demo\n');
    await writeText(path.join(root, 'Dockerfile'), 'FROM node:20\n');
    await writeText(path.join(root, '.env.example'), 'PORT=3000\n');
    await writeText(path.join(root, 'src', 'index.ts'), 'export {};\n');

    const result = await scanRepository(root);

    expect(result.rootPath).toBe(path.resolve(root));
    expect(result.hasPackageJson).toBe(true);
    expect(result.hasComposerJson).toBe(false);
    expect(result.hasReadme).toBe(true);
    expect(result.hasDockerfile).toBe(true);
    expect(result.packageManagers).toEqual(expect.arrayContaining(['npm']));
    expect(result.languages).toEqual(
      expect.arrayContaining(['TypeScript', 'JavaScript'])
    );
    expect(result.packageJson).toEqual(
      expect.objectContaining({
        path: 'package.json',
        name: 'demo-app',
        version: '1.2.3',
        dependencies: expect.arrayContaining(['next', 'react']),
        devDependencies: expect.arrayContaining(['typescript']),
      })
    );
    expect(result.readmePaths).toEqual(expect.arrayContaining(['README.md']));
    expect(result.dockerfilePaths.length).toBeGreaterThan(0);
    expect(result.environmentFiles).toEqual(
      expect.arrayContaining(['.env.example'])
    );
    expect(result.frameworks.some((f) => f.name === 'Next.js')).toBe(true);
  });

  it('scans a Laravel-style repository', async () => {
    await writeJson(path.join(root, 'composer.json'), {
      name: 'acme/blog',
      require: {
        'laravel/framework': '^11.0',
        php: '^8.2',
      },
      'require-dev': {
        'phpunit/phpunit': '^11.0',
      },
    });
    await writeText(path.join(root, 'artisan'), '#!/usr/bin/env php\n');
    await writeText(path.join(root, 'app', 'Models', 'User.php'), '<?php\n');
    await writeText(path.join(root, 'README.md'), '# Blog\n');

    const result = await scanRepository(root);

    expect(result.hasComposerJson).toBe(true);
    expect(result.hasPackageJson).toBe(false);
    expect(result.packageManagers).toEqual(expect.arrayContaining(['composer']));
    expect(result.languages).toEqual(expect.arrayContaining(['PHP']));
    expect(result.composerJson).toEqual(
      expect.objectContaining({
        path: 'composer.json',
        name: 'acme/blog',
        require: expect.arrayContaining(['laravel/framework', 'php']),
        requireDev: expect.arrayContaining(['phpunit/phpunit']),
      })
    );
    expect(result.frameworks.some((f) => f.name === 'Laravel')).toBe(true);
  });

  it('ignores node_modules when detecting languages', async () => {
    await writeJson(path.join(root, 'package.json'), {
      name: 'app',
      dependencies: {},
    });
    await writeText(path.join(root, 'src', 'main.ts'), 'export {};\n');
    await writeText(
      path.join(root, 'node_modules', 'leftpad', 'index.js'),
      'module.exports = () => {};\n'
    );

    const result = await scanRepository(root);

    expect(result.languages).toContain('TypeScript');
    // JavaScript comes from package.json manifest hint, not node_modules
    expect(result.languages).toContain('JavaScript');
  });

  it('returns empty markers for an empty directory', async () => {
    const result = await scanRepository(root);

    expect(result.hasPackageJson).toBe(false);
    expect(result.hasComposerJson).toBe(false);
    expect(result.hasDockerfile).toBe(false);
    expect(result.hasReadme).toBe(false);
    expect(result.packageJson).toBeNull();
    expect(result.composerJson).toBeNull();
    expect(result.frameworks).toEqual([]);
    expect(result.languages).toEqual([]);
    expect(result.packageManagers).toEqual([]);
  });
});

import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import fs from 'fs-extra';
import { detectFrameworks } from '../services/frameworkDetection.service.js';
import {
  cleanupDir,
  createTempDir,
  writeJson,
  writeText,
} from './helpers.js';

describe('detectFrameworks', () => {
  let root: string;

  beforeEach(async () => {
    root = await createTempDir('framework-fixture-');
  });

  afterEach(async () => {
    await cleanupDir(root);
  });

  it('detects Next.js and demotes React when both are present', async () => {
    await writeJson(path.join(root, 'package.json'), {
      name: 'next-app',
      dependencies: {
        next: '14.0.0',
        react: '18.2.0',
        'react-dom': '18.2.0',
      },
    });
    await writeText(path.join(root, 'next.config.js'), 'module.exports = {};\n');
    await writeText(path.join(root, 'app', 'layout.tsx'), 'export default function Layout() {}\n');

    const results = await detectFrameworks(root, ['package.json'], []);

    const next = results.find((r) => r.name === 'Next.js');
    const react = results.find((r) => r.name === 'React');

    expect(next).toBeDefined();
    expect(next!.confidence).toBeGreaterThanOrEqual(0.9);
    expect(react).toBeDefined();
    expect(react!.confidence).toBeLessThanOrEqual(0.55);
    expect(react!.evidence).toEqual(
      expect.arrayContaining(['demoted: Next.js is primary'])
    );
    expect(results[0]?.name).toBe('Next.js');
  });

  it('detects Laravel from composer and artisan', async () => {
    await writeJson(path.join(root, 'composer.json'), {
      name: 'acme/laravel-app',
      require: {
        'laravel/framework': '^11.0',
        php: '^8.2',
      },
    });
    await writeText(path.join(root, 'artisan'), '#!/usr/bin/env php\n');
    await writeText(
      path.join(root, 'bootstrap', 'app.php'),
      '<?php\n'
    );

    const results = await detectFrameworks(root, [], ['composer.json']);
    const laravel = results.find((r) => r.name === 'Laravel');

    expect(laravel).toBeDefined();
    expect(laravel!.confidence).toBeGreaterThanOrEqual(0.8);
    expect(laravel!.evidence.some((e) => e.includes('laravel/framework'))).toBe(
      true
    );
  });

  it('detects Express from package.json and import usage', async () => {
    await writeJson(path.join(root, 'package.json'), {
      name: 'api',
      dependencies: { express: '^5.0.0' },
    });
    await writeText(
      path.join(root, 'server.ts'),
      `import express from 'express';\nconst app = express();\n`
    );

    const results = await detectFrameworks(root, ['package.json'], []);
    const express = results.find((r) => r.name === 'Express');

    expect(express).toBeDefined();
    expect(express!.confidence).toBeGreaterThanOrEqual(0.7);
    expect(express!.evidence.some((e) => /import\/require/.test(e))).toBe(true);
  });

  it('detects NestJS from @nestjs/core and nest-cli.json', async () => {
    await writeJson(path.join(root, 'package.json'), {
      dependencies: { '@nestjs/core': '^10.0.0' },
    });
    await writeJson(path.join(root, 'nest-cli.json'), {
      collection: '@nestjs/schematics',
    });
    await writeText(
      path.join(root, 'src', 'app.module.ts'),
      'export class AppModule {}\n'
    );

    const results = await detectFrameworks(root, ['package.json'], []);
    const nest = results.find((r) => r.name === 'NestJS');

    expect(nest).toBeDefined();
    expect(nest!.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it('detects Flutter from pubspec.yaml', async () => {
    await writeText(
      path.join(root, 'pubspec.yaml'),
      [
        'name: demo',
        'environment:',
        '  sdk: ">=3.0.0 <4.0.0"',
        'dependencies:',
        '  flutter:',
        '    sdk: flutter',
        '',
      ].join('\n')
    );
    await writeText(path.join(root, 'lib', 'main.dart'), 'void main() {}\n');
    await fs.ensureDir(path.join(root, 'android'));
    await fs.ensureDir(path.join(root, 'ios'));

    const results = await detectFrameworks(root, [], []);
    const flutter = results.find((r) => r.name === 'Flutter');

    expect(flutter).toBeDefined();
    expect(flutter!.confidence).toBeGreaterThanOrEqual(0.75);
  });

  it('omits frameworks below the confidence floor', async () => {
    // Only a lone .vue file → Vue score 0.15 (< 0.4)
    await writeText(path.join(root, 'Widget.vue'), '<template></template>\n');

    const results = await detectFrameworks(root, [], []);

    expect(results.find((r) => r.name === 'Vue')).toBeUndefined();
    expect(results).toEqual([]);
  });

  it('detects Nuxt and demotes Vue', async () => {
    await writeJson(path.join(root, 'package.json'), {
      dependencies: {
        nuxt: '^3.0.0',
        vue: '^3.0.0',
      },
    });
    await writeText(path.join(root, 'nuxt.config.ts'), 'export default {};\n');
    await writeText(path.join(root, 'app.vue'), '<template></template>\n');

    const results = await detectFrameworks(root, ['package.json'], []);
    const nuxt = results.find((r) => r.name === 'Nuxt');
    const vue = results.find((r) => r.name === 'Vue');

    expect(nuxt).toBeDefined();
    expect(nuxt!.confidence).toBeGreaterThanOrEqual(0.9);
    expect(vue).toBeDefined();
    expect(vue!.confidence).toBeLessThanOrEqual(0.55);
  });
});

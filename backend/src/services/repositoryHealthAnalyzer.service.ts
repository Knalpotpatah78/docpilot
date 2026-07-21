import path from 'node:path';
import fs from 'fs-extra';
import { SCAN_IGNORE_PATTERNS } from '../shared/constants/scanIgnore.js';
import { AppError } from '../shared/errors/AppError.js';
import { findFiles } from '../shared/fs/glob.js';
import { readJsonSafe } from '../shared/fs/readJsonSafe.js';
import { toPosixRelative, uniqueSorted } from '../shared/path/posix.js';
import type {
  HealthCheckId,
  HealthCheckResult,
  RepositoryHealthResult,
} from '../types/repositoryHealth.js';

const CHECK_MAX_SCORE = 10;
const TOTAL_CHECKS = 10;

const CHECK_LABELS: Record<HealthCheckId, string> = {
  readme: 'README',
  license: 'LICENSE',
  gitignore: '.gitignore',
  envExample: '.env.example',
  dockerfile: 'Dockerfile',
  dockerCompose: 'docker-compose.yml',
  githubActions: 'GitHub Actions',
  tests: 'Tests',
  documentation: 'Documentation',
  lint: 'Lint configuration',
};

const toRelativePaths = (rootPath: string, absolutePaths: string[]): string[] =>
  uniqueSorted(absolutePaths.map((filePath) => toPosixRelative(rootPath, filePath)));

const buildCheck = (
  id: HealthCheckId,
  passed: boolean,
  paths: string[],
  details: string,
  score?: number
): HealthCheckResult => ({
  id,
  label: CHECK_LABELS[id],
  passed,
  score: score ?? (passed ? CHECK_MAX_SCORE : 0),
  maxScore: CHECK_MAX_SCORE,
  paths,
  details,
});

const scoreToGrade = (score: number): string => {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
};

const discoverHealthFiles = async (rootPath: string) => {
  const globOptions = {
    cwd: rootPath,
    absolute: true,
    ignore: SCAN_IGNORE_PATTERNS,
    dot: true,
    caseSensitiveMatch: false,
  };

  const [
    readmePaths,
    licensePaths,
    gitignorePaths,
    envExamplePaths,
    dockerfilePaths,
    dockerComposePaths,
    githubWorkflowPaths,
    testFilePaths,
    testConfigPaths,
    documentationPaths,
    lintConfigPaths,
    packageJsonPaths,
  ] = await Promise.all([
    findFiles(
      [
        'README',
        'README.md',
        'README.txt',
        'README.rst',
        'Readme.md',
        '**/README',
        '**/README.md',
        '**/README.txt',
        '**/README.rst',
        '**/Readme.md',
      ],
      globOptions
    ),
    findFiles(
      [
        'LICENSE',
        'LICENSE.md',
        'LICENSE.txt',
        'LICENSE-MIT',
        'LICENSE-MIT.txt',
        'COPYING',
        'COPYING.md',
      ],
      globOptions
    ),
    findFiles(['.gitignore', '**/.gitignore'], globOptions),
    findFiles(['.env.example', '**/.env.example', '**/.env.sample', '**/.env.template'], globOptions),
    findFiles(
      ['Dockerfile', 'dockerfile', '*.Dockerfile', 'Dockerfile.*', '**/Dockerfile', '**/dockerfile'],
      globOptions
    ),
    findFiles(
      [
        'docker-compose.yml',
        'docker-compose.yaml',
        'compose.yml',
        'compose.yaml',
        '**/docker-compose.yml',
        '**/docker-compose.yaml',
      ],
      globOptions
    ),
    findFiles(['.github/workflows/*.{yml,yaml}'], globOptions),
    findFiles(
      [
        '**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}',
        '**/__tests__/**',
        '**/tests/**/*.{js,jsx,ts,tsx,py,go,rs,java}',
        '**/test/**/*.{js,jsx,ts,tsx,py,go,rs,java}',
      ],
      globOptions
    ),
    findFiles(
      [
        'jest.config.*',
        'vitest.config.*',
        'playwright.config.*',
        'cypress.config.*',
        'pytest.ini',
        'phpunit.xml*',
      ],
      globOptions
    ),
    findFiles(
      [
        'docs/**',
        'doc/**',
        'CONTRIBUTING.md',
        'CHANGELOG.md',
        'ARCHITECTURE.md',
        '**/*.md',
      ],
      { ...globOptions, onlyFiles: true }
    ),
    findFiles(
      [
        '.eslintrc',
        '.eslintrc.*',
        'eslint.config.*',
        '.prettierrc',
        '.prettierrc.*',
        'prettier.config.*',
        '.editorconfig',
        'biome.json',
        'biome.jsonc',
        'ruff.toml',
        '.flake8',
        'pyproject.toml',
        '.golangci.yml',
        '.golangci.yaml',
        'rustfmt.toml',
        '.rubocop.yml',
        'stylelint.config.*',
      ],
      globOptions
    ),
    findFiles(['**/package.json'], globOptions),
  ]);

  return {
    readmePaths: toRelativePaths(rootPath, readmePaths),
    licensePaths: toRelativePaths(rootPath, licensePaths),
    gitignorePaths: toRelativePaths(rootPath, gitignorePaths),
    envExamplePaths: toRelativePaths(rootPath, envExamplePaths),
    dockerfilePaths: toRelativePaths(rootPath, dockerfilePaths),
    dockerComposePaths: toRelativePaths(rootPath, dockerComposePaths),
    githubWorkflowPaths: toRelativePaths(rootPath, githubWorkflowPaths),
    testFilePaths: toRelativePaths(rootPath, testFilePaths),
    testConfigPaths: toRelativePaths(rootPath, testConfigPaths),
    documentationPaths: toRelativePaths(rootPath, documentationPaths),
    lintConfigPaths: toRelativePaths(rootPath, lintConfigPaths),
    packageJsonPaths: toRelativePaths(rootPath, packageJsonPaths),
  };
};

const hasPackageJsonTestScript = async (
  rootPath: string,
  packageJsonPaths: string[]
): Promise<boolean> => {
  for (const relativePath of packageJsonPaths) {
    const data = await readJsonSafe<{ scripts?: Record<string, string> }>(
      path.join(rootPath, relativePath)
    );
    if (data?.scripts?.test && data.scripts.test.trim().length > 0) {
      return true;
    }
  }

  return false;
};

const filterDocumentationPaths = (paths: string[]): string[] =>
  uniqueSorted(
    paths.filter((relativePath) => {
      const normalized = relativePath.replace(/\\/g, '/').toLowerCase();
      const base = path.posix.basename(normalized);

      if (['readme.md', 'readme.txt', 'readme.rst', 'readme'].includes(base)) {
        return false;
      }

      if (normalized.startsWith('docs/') || normalized.startsWith('doc/')) {
        return true;
      }

      return ['contributing.md', 'changelog.md', 'architecture.md'].includes(base);
    })
  );

const evaluateChecks = async (
  rootPath: string,
  files: Awaited<ReturnType<typeof discoverHealthFiles>>
): Promise<Record<HealthCheckId, HealthCheckResult>> => {
  const readmeAtRoot = files.readmePaths.some((relativePath) => {
    const normalized = relativePath.replace(/\\/g, '/');
    const base = path.posix.basename(normalized).toLowerCase();
    return (
      !normalized.includes('/') &&
      ['readme', 'readme.md', 'readme.txt', 'readme.rst'].includes(base)
    );
  });
  const readmeCheck = buildCheck(
    'readme',
    files.readmePaths.length > 0,
    files.readmePaths,
    readmeAtRoot
      ? 'README found at repository root.'
      : files.readmePaths.length > 0
        ? 'README found, but not at repository root.'
        : 'No README file detected.',
    files.readmePaths.length === 0 ? 0 : readmeAtRoot ? CHECK_MAX_SCORE : 7
  );

  const licenseCheck = buildCheck(
    'license',
    files.licensePaths.length > 0,
    files.licensePaths,
    files.licensePaths.length > 0
      ? 'License file detected.'
      : 'No LICENSE file detected.'
  );

  const gitignoreCheck = buildCheck(
    'gitignore',
    files.gitignorePaths.length > 0,
    files.gitignorePaths,
    files.gitignorePaths.length > 0
      ? '.gitignore file detected.'
      : 'No .gitignore file detected.'
  );

  const envExampleCheck = buildCheck(
    'envExample',
    files.envExamplePaths.length > 0,
    files.envExamplePaths,
    files.envExamplePaths.length > 0
      ? 'Environment example file detected.'
      : 'No .env.example (or equivalent) file detected.'
  );

  const dockerfileCheck = buildCheck(
    'dockerfile',
    files.dockerfilePaths.length > 0,
    files.dockerfilePaths,
    files.dockerfilePaths.length > 0
      ? 'Dockerfile detected.'
      : 'No Dockerfile detected.'
  );

  const dockerComposeCheck = buildCheck(
    'dockerCompose',
    files.dockerComposePaths.length > 0,
    files.dockerComposePaths,
    files.dockerComposePaths.length > 0
      ? 'Docker Compose file detected.'
      : 'No docker-compose.yml file detected.'
  );

  const githubActionsCheck = buildCheck(
    'githubActions',
    files.githubWorkflowPaths.length > 0,
    files.githubWorkflowPaths,
    files.githubWorkflowPaths.length > 0
      ? 'GitHub Actions workflow(s) detected.'
      : 'No GitHub Actions workflows found under .github/workflows.'
  );

  const hasTestScript = await hasPackageJsonTestScript(rootPath, files.packageJsonPaths);
  const testPaths = uniqueSorted([...files.testFilePaths, ...files.testConfigPaths]);
  const testsPassed = testPaths.length > 0 || hasTestScript;
  const testsCheck = buildCheck(
    'tests',
    testsPassed,
    testPaths,
    hasTestScript && testPaths.length > 0
      ? 'Test files and a package.json test script detected.'
      : hasTestScript
        ? 'package.json defines a test script.'
        : testPaths.length > 0
          ? 'Test files or test configuration detected.'
          : 'No test files or test configuration detected.',
    testsPassed ? CHECK_MAX_SCORE : 0
  );

  const documentationPaths = filterDocumentationPaths(files.documentationPaths);
  const documentationCheck = buildCheck(
    'documentation',
    documentationPaths.length > 0,
    documentationPaths,
    documentationPaths.length > 0
      ? 'Project documentation files or docs directory detected.'
      : 'No dedicated documentation (docs/, CONTRIBUTING.md, etc.) detected.'
  );

  const lintCheck = buildCheck(
    'lint',
    files.lintConfigPaths.length > 0,
    files.lintConfigPaths,
    files.lintConfigPaths.length > 0
      ? 'Lint or formatter configuration detected.'
      : 'No lint or formatter configuration detected.'
  );

  return {
    readme: readmeCheck,
    license: licenseCheck,
    gitignore: gitignoreCheck,
    envExample: envExampleCheck,
    dockerfile: dockerfileCheck,
    dockerCompose: dockerComposeCheck,
    githubActions: githubActionsCheck,
    tests: testsCheck,
    documentation: documentationCheck,
    lint: lintCheck,
  };
};

/**
 * Analyzes repository hygiene signals and returns a 0–100 health score.
 */
export const analyzeRepositoryHealth = async (
  rootPath: string
): Promise<RepositoryHealthResult> => {
  if (!rootPath?.trim()) {
    throw new AppError('Repository path is required.', 400);
  }

  const resolvedRoot = path.resolve(rootPath);
  const exists = await fs.pathExists(resolvedRoot);

  if (!exists) {
    throw new AppError('Repository path not found.', 404);
  }

  const stats = await fs.stat(resolvedRoot);
  if (!stats.isDirectory()) {
    throw new AppError('Repository path must be a directory.', 400);
  }

  const files = await discoverHealthFiles(resolvedRoot);
  const checks = await evaluateChecks(resolvedRoot, files);

  const score = Object.values(checks).reduce((total, check) => total + check.score, 0);
  const passed = Object.values(checks).filter((check) => check.passed).length;
  const missing = Object.values(checks)
    .filter((check) => !check.passed)
    .map((check) => check.id);

  return {
    rootPath: resolvedRoot,
    score,
    maxScore: CHECK_MAX_SCORE * TOTAL_CHECKS,
    grade: scoreToGrade(score),
    checks,
    summary: {
      passed,
      total: TOTAL_CHECKS,
      missing,
    },
  };
};

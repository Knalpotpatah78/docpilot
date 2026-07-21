import path from 'node:path';
import fs from 'fs-extra';
import { SCAN_IGNORE_PATTERNS } from '../shared/constants/scanIgnore.js';
import { AppError } from '../shared/errors/AppError.js';
import { findFiles } from '../shared/fs/glob.js';
import { readJsonSafe } from '../shared/fs/readJsonSafe.js';
import { toPosixRelative, uniqueSorted } from '../shared/path/posix.js';
import { detectFrameworks } from './frameworkDetection.service.js';
import type {
  ComposerJsonSummary,
  PackageJsonSummary,
  RepositoryScanResult,
} from '../types/scan.js';

const LANGUAGE_EXTENSIONS: Record<string, string> = {
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.py': 'Python',
  '.php': 'PHP',
  '.go': 'Go',
  '.rs': 'Rust',
  '.java': 'Java',
  '.kt': 'Kotlin',
  '.rb': 'Ruby',
  '.cs': 'C#',
  '.cpp': 'C++',
  '.cc': 'C++',
  '.cxx': 'C++',
  '.c': 'C',
  '.h': 'C',
  '.hpp': 'C++',
  '.swift': 'Swift',
  '.dart': 'Dart',
  '.scala': 'Scala',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.bash': 'Shell',
  '.ps1': 'PowerShell',
  '.r': 'R',
  '.lua': 'Lua',
  '.ex': 'Elixir',
  '.exs': 'Elixir',
  '.hs': 'Haskell',
  '.clj': 'Clojure',
  '.fs': 'F#',
  '.ml': 'OCaml',
};

const dependencyNames = (
  deps: Record<string, string> | undefined
): string[] => (deps ? Object.keys(deps) : []);

const detectPackageManagers = async (
  rootPath: string,
  hasPackageJson: boolean,
  hasComposerJson: boolean
): Promise<string[]> => {
  const managers = new Set<string>();

  const markers: Array<{ manager: string; patterns: string[] }> = [
    { manager: 'npm', patterns: ['**/package-lock.json'] },
    { manager: 'yarn', patterns: ['**/yarn.lock'] },
    { manager: 'pnpm', patterns: ['**/pnpm-lock.yaml'] },
    { manager: 'bun', patterns: ['**/bun.lockb', '**/bun.lock'] },
    { manager: 'composer', patterns: ['**/composer.lock', '**/composer.json'] },
    { manager: 'pip', patterns: ['**/requirements.txt', '**/Pipfile'] },
    { manager: 'poetry', patterns: ['**/poetry.lock', '**/pyproject.toml'] },
    { manager: 'cargo', patterns: ['**/Cargo.toml'] },
    { manager: 'go modules', patterns: ['**/go.mod'] },
    { manager: 'maven', patterns: ['**/pom.xml'] },
    { manager: 'gradle', patterns: ['**/build.gradle', '**/build.gradle.kts'] },
    { manager: 'bundler', patterns: ['**/Gemfile'] },
    { manager: 'pub', patterns: ['**/pubspec.yaml'] },
  ];

  await Promise.all(
    markers.map(async ({ manager, patterns }) => {
      const matches = await findFiles(patterns, {
        cwd: rootPath,
        absolute: true,
        ignore: SCAN_IGNORE_PATTERNS,
        deep: 6,
      });

      if (matches.length > 0) {
        managers.add(manager);
      }
    })
  );

  // Fallback when package.json exists without a lockfile
  if (hasPackageJson && !['npm', 'yarn', 'pnpm', 'bun'].some((m) => managers.has(m))) {
    managers.add('npm');
  }

  if (hasComposerJson) {
    managers.add('composer');
  }

  return uniqueSorted(managers);
};

const detectLanguages = async (rootPath: string): Promise<string[]> => {
  const languages = new Set<string>();

  const files = await findFiles('**/*', {
    cwd: rootPath,
    absolute: true,
    ignore: SCAN_IGNORE_PATTERNS,
    deep: 8,
  });

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const language = LANGUAGE_EXTENSIONS[ext];
    if (language) {
      languages.add(language);
    }
  }

  // Manifest-based language hints when source files are sparse
  const manifestHints: Array<{ language: string; patterns: string[] }> = [
    { language: 'Python', patterns: ['**/requirements.txt', '**/pyproject.toml', '**/setup.py'] },
    { language: 'PHP', patterns: ['**/composer.json'] },
    { language: 'Go', patterns: ['**/go.mod'] },
    { language: 'Rust', patterns: ['**/Cargo.toml'] },
    { language: 'Ruby', patterns: ['**/Gemfile'] },
    { language: 'Java', patterns: ['**/pom.xml', '**/build.gradle', '**/build.gradle.kts'] },
    { language: 'JavaScript', patterns: ['**/package.json'] },
  ];

  await Promise.all(
    manifestHints.map(async ({ language, patterns }) => {
      const matches = await findFiles(patterns, {
        cwd: rootPath,
        absolute: true,
        ignore: SCAN_IGNORE_PATTERNS,
        deep: 6,
      });
      if (matches.length > 0) {
        languages.add(language);
      }
    })
  );

  return uniqueSorted(languages);
};

const detectFileMarkers = async (
  rootPath: string
): Promise<{
  packageJsonPaths: string[];
  composerJsonPaths: string[];
  dockerfilePaths: string[];
  readmePaths: string[];
  environmentFiles: string[];
}> => {
  const [
    packageJsonPaths,
    composerJsonPaths,
    dockerfilePaths,
    readmePaths,
    environmentFiles,
  ] = await Promise.all([
    findFiles('**/package.json', {
      cwd: rootPath,
      absolute: true,
      ignore: SCAN_IGNORE_PATTERNS,
    }),
    findFiles('**/composer.json', {
      cwd: rootPath,
      absolute: true,
      ignore: SCAN_IGNORE_PATTERNS,
    }),
    findFiles(
      ['**/Dockerfile', '**/dockerfile', '**/*.Dockerfile', '**/Dockerfile.*'],
      {
        cwd: rootPath,
        absolute: true,
        ignore: SCAN_IGNORE_PATTERNS,
        caseSensitiveMatch: false,
      }
    ),
    findFiles(
      ['**/README', '**/README.md', '**/README.txt', '**/README.rst', '**/Readme.md'],
      {
        cwd: rootPath,
        absolute: true,
        ignore: SCAN_IGNORE_PATTERNS,
        caseSensitiveMatch: false,
      }
    ),
    findFiles(
      [
        '**/.env',
        '**/.env.*',
        '**/*.env',
        '**/.env.example',
        '**/.env.local',
        '**/.env.development',
        '**/.env.production',
        '**/.env.test',
      ],
      { cwd: rootPath, absolute: true, ignore: SCAN_IGNORE_PATTERNS, dot: true }
    ),
  ]);

  return {
    packageJsonPaths: uniqueSorted(
      packageJsonPaths.map((p) => toPosixRelative(rootPath, p))
    ),
    composerJsonPaths: uniqueSorted(
      composerJsonPaths.map((p) => toPosixRelative(rootPath, p))
    ),
    dockerfilePaths: uniqueSorted(
      dockerfilePaths.map((p) => toPosixRelative(rootPath, p))
    ),
    readmePaths: uniqueSorted(
      readmePaths.map((p) => toPosixRelative(rootPath, p))
    ),
    environmentFiles: uniqueSorted(
      environmentFiles.map((p) => toPosixRelative(rootPath, p))
    ),
  };
};

const summarizePackageJson = async (
  rootPath: string,
  relativePath: string | undefined
): Promise<PackageJsonSummary | null> => {
  if (!relativePath) {
    return null;
  }

  const absolutePath = path.join(rootPath, relativePath);
  const data = await readJsonSafe<{
    name?: string;
    version?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  }>(absolutePath);

  if (!data) {
    return { path: relativePath, dependencies: [], devDependencies: [] };
  }

  return {
    path: relativePath,
    name: data.name,
    version: data.version,
    dependencies: dependencyNames(data.dependencies),
    devDependencies: dependencyNames(data.devDependencies),
  };
};

const summarizeComposerJson = async (
  rootPath: string,
  relativePath: string | undefined
): Promise<ComposerJsonSummary | null> => {
  if (!relativePath) {
    return null;
  }

  const absolutePath = path.join(rootPath, relativePath);
  const data = await readJsonSafe<{
    name?: string;
    require?: Record<string, string>;
    'require-dev'?: Record<string, string>;
  }>(absolutePath);

  if (!data) {
    return { path: relativePath, require: [], requireDev: [] };
  }

  return {
    path: relativePath,
    name: data.name,
    require: dependencyNames(data.require),
    requireDev: dependencyNames(data['require-dev']),
  };
};

/**
 * Scans a repository directory and returns structured detection results.
 */
export const scanRepository = async (
  rootPath: string
): Promise<RepositoryScanResult> => {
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

  const markers = await detectFileMarkers(resolvedRoot);
  const hasPackageJson = markers.packageJsonPaths.length > 0;
  const hasComposerJson = markers.composerJsonPaths.length > 0;

  const [packageJson, composerJson, languages, packageManagers, frameworks] =
    await Promise.all([
      summarizePackageJson(resolvedRoot, markers.packageJsonPaths[0]),
      summarizeComposerJson(resolvedRoot, markers.composerJsonPaths[0]),
      detectLanguages(resolvedRoot),
      detectPackageManagers(resolvedRoot, hasPackageJson, hasComposerJson),
      detectFrameworks(
        resolvedRoot,
        markers.packageJsonPaths,
        markers.composerJsonPaths
      ),
    ]);

  return {
    rootPath: resolvedRoot,
    frameworks,
    languages,
    packageManagers,
    hasPackageJson,
    hasComposerJson,
    hasDockerfile: markers.dockerfilePaths.length > 0,
    hasReadme: markers.readmePaths.length > 0,
    packageJson,
    composerJson,
    dockerfilePaths: markers.dockerfilePaths,
    readmePaths: markers.readmePaths,
    environmentFiles: markers.environmentFiles,
  };
};

import path from 'node:path';
import fs from 'fs-extra';
import { SCAN_IGNORE_PATTERNS } from '../shared/constants/scanIgnore.js';
import { findFiles } from '../shared/fs/glob.js';
import { readJsonSafe } from '../shared/fs/readJsonSafe.js';
import type { FrameworkDetection, SupportedFramework } from '../types/scan.js';

/** Minimum confidence required to include a framework in results. */
const MIN_CONFIDENCE = 0.4;

type Accumulator = Map<
  SupportedFramework,
  { score: number; evidence: Set<string> }
>;

const clamp = (value: number): number =>
  Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;

const addSignal = (
  acc: Accumulator,
  name: SupportedFramework,
  weight: number,
  evidence: string
): void => {
  const current = acc.get(name) ?? { score: 0, evidence: new Set<string>() };
  current.score = Math.min(1, current.score + weight);
  current.evidence.add(evidence);
  acc.set(name, current);
};

const fileExistsRelative = async (
  rootPath: string,
  relativePath: string
): Promise<boolean> => fs.pathExists(path.join(rootPath, relativePath));

const findFirst = async (
  rootPath: string,
  patterns: string[],
  deep = 6
): Promise<string | null> => {
  const matches = await findFiles(patterns, {
    cwd: rootPath,
    absolute: false,
    ignore: SCAN_IGNORE_PATTERNS,
    deep,
  });
  return matches[0] ?? null;
};

/** Maps dependency name → first package.json / composer.json that declares it. */
type DependencyIndex = Map<string, string>;

const collectNodeDependencies = async (
  rootPath: string,
  packageJsonPaths: string[]
): Promise<DependencyIndex> => {
  const deps: DependencyIndex = new Map();

  const results = await Promise.all(
    packageJsonPaths.map(async (relativePath) => {
      const data = await readJsonSafe<{
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        peerDependencies?: Record<string, string>;
      }>(path.join(rootPath, relativePath));

      return { relativePath, data };
    })
  );

  for (const { relativePath, data } of results) {
    if (!data) {
      continue;
    }

    for (const section of [
      data.dependencies,
      data.devDependencies,
      data.peerDependencies,
    ]) {
      if (section) {
        for (const name of Object.keys(section)) {
          if (!deps.has(name)) {
            deps.set(name, relativePath);
          }
        }
      }
    }
  }

  return deps;
};

const collectComposerPackages = async (
  rootPath: string,
  composerJsonPaths: string[]
): Promise<DependencyIndex> => {
  const packages: DependencyIndex = new Map();

  const results = await Promise.all(
    composerJsonPaths.map(async (relativePath) => {
      const data = await readJsonSafe<{
        require?: Record<string, string>;
        'require-dev'?: Record<string, string>;
      }>(path.join(rootPath, relativePath));

      return { relativePath, data };
    })
  );

  for (const { relativePath, data } of results) {
    if (!data) {
      continue;
    }

    for (const section of [data.require, data['require-dev']]) {
      if (section) {
        for (const name of Object.keys(section)) {
          if (!packages.has(name)) {
            packages.set(name, relativePath);
          }
        }
      }
    }
  }

  return packages;
};

const findDeclaredPackage = (
  index: DependencyIndex,
  packageNames: string[]
): { pkg: string; source: string } | null => {
  for (const pkg of packageNames) {
    const source = index.get(pkg);
    if (source) {
      return { pkg, source };
    }
  }
  return null;
};

const detectLaravel = async (
  rootPath: string,
  composerPackages: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(composerPackages, ['laravel/framework']);
  if (declared) {
    addSignal(acc, 'Laravel', 0.7, `${declared.source}: ${declared.pkg}`);
  }

  if (await fileExistsRelative(rootPath, 'artisan')) {
    addSignal(acc, 'Laravel', 0.15, 'artisan CLI');
  }

  const bootstrap = await findFirst(rootPath, [
    '**/bootstrap/app.php',
    '**/config/app.php',
  ]);
  if (bootstrap) {
    addSignal(acc, 'Laravel', 0.1, bootstrap);
  }

  const httpKernel = await findFirst(rootPath, [
    '**/app/Http/Kernel.php',
    '**/app/Providers/AppServiceProvider.php',
  ]);
  if (httpKernel) {
    addSignal(acc, 'Laravel', 0.05, httpKernel);
  }
};

const detectCodeIgniter = async (
  rootPath: string,
  composerPackages: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(composerPackages, [
    'codeigniter4/framework',
  ]);
  if (declared) {
    addSignal(acc, 'CodeIgniter', 0.7, `${declared.source}: ${declared.pkg}`);
  }

  // CodeIgniter 3 classic layout
  const ci3System = await findFirst(rootPath, [
    '**/system/core/CodeIgniter.php',
    '**/system/CodeIgniter.php',
  ]);
  if (ci3System) {
    addSignal(acc, 'CodeIgniter', 0.55, ci3System);
  }

  if (await fileExistsRelative(rootPath, 'spark')) {
    addSignal(acc, 'CodeIgniter', 0.15, 'spark CLI');
  }

  const ciConfig = await findFirst(rootPath, [
    '**/app/Config/Paths.php',
    '**/application/config/config.php',
  ]);
  if (ciConfig) {
    addSignal(acc, 'CodeIgniter', 0.1, ciConfig);
  }
};

const detectNextJs = async (
  rootPath: string,
  nodeDeps: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(nodeDeps, ['next']);
  if (declared) {
    addSignal(acc, 'Next.js', 0.7, `${declared.source}: ${declared.pkg}`);
  }

  const config = await findFirst(rootPath, [
    '**/next.config.js',
    '**/next.config.mjs',
    '**/next.config.ts',
    '**/next.config.cjs',
  ]);
  if (config) {
    addSignal(acc, 'Next.js', 0.2, config);
  }

  const appDir = await findFirst(rootPath, [
    '**/app/layout.tsx',
    '**/app/layout.jsx',
    '**/app/page.tsx',
    '**/pages/_app.tsx',
    '**/pages/_app.jsx',
    '**/pages/index.tsx',
    '**/pages/index.jsx',
  ]);
  if (appDir) {
    addSignal(acc, 'Next.js', 0.1, appDir);
  }
};

const detectReact = async (
  rootPath: string,
  nodeDeps: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(nodeDeps, ['react']);
  if (declared) {
    addSignal(acc, 'React', 0.65, `${declared.source}: ${declared.pkg}`);
  }

  const jsxFiles = await findFiles(['**/*.jsx', '**/*.tsx'], {
    cwd: rootPath,
    absolute: false,
    ignore: SCAN_IGNORE_PATTERNS,
    deep: 5,
  });
  if (jsxFiles.length > 0) {
    addSignal(acc, 'React', 0.1, `${jsxFiles.length} JSX/TSX file(s)`);
  }

  if (await fileExistsRelative(rootPath, 'public/index.html')) {
    // CRA / Vite SPA hint — only boost if react already suspected
    if (acc.has('React')) {
      addSignal(acc, 'React', 0.05, 'public/index.html');
    }
  }
};

const detectNuxt = async (
  rootPath: string,
  nodeDeps: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(nodeDeps, ['nuxt']);
  if (declared) {
    addSignal(acc, 'Nuxt', 0.7, `${declared.source}: ${declared.pkg}`);
  }

  const config = await findFirst(rootPath, [
    '**/nuxt.config.js',
    '**/nuxt.config.ts',
    '**/nuxt.config.mjs',
  ]);
  if (config) {
    addSignal(acc, 'Nuxt', 0.2, config);
  }

  const appVue = await findFirst(rootPath, [
    '**/app.vue',
    '**/pages/index.vue',
  ]);
  if (appVue) {
    addSignal(acc, 'Nuxt', 0.1, appVue);
  }
};

const detectVue = async (
  rootPath: string,
  nodeDeps: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(nodeDeps, ['vue']);
  if (declared) {
    addSignal(acc, 'Vue', 0.65, `${declared.source}: ${declared.pkg}`);
  }

  const vueFiles = await findFiles('**/*.vue', {
    cwd: rootPath,
    absolute: false,
    ignore: SCAN_IGNORE_PATTERNS,
    deep: 5,
  });
  if (vueFiles.length > 0) {
    addSignal(acc, 'Vue', 0.15, `${vueFiles.length} .vue file(s)`);
  }

  const viteVue = await findFirst(rootPath, ['**/vite.config.*']);
  if (viteVue && acc.has('Vue')) {
    addSignal(acc, 'Vue', 0.05, viteVue);
  }
};

const detectExpress = async (
  rootPath: string,
  nodeDeps: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(nodeDeps, ['express']);
  if (declared) {
    addSignal(acc, 'Express', 0.7, `${declared.source}: ${declared.pkg}`);
  }

  // Lightweight source hint without parsing entire trees
  const entryCandidates = await findFiles(
    ['**/server.js', '**/server.ts', '**/app.js', '**/app.ts', '**/index.js', '**/index.ts'],
    { cwd: rootPath, absolute: true, ignore: SCAN_IGNORE_PATTERNS, deep: 3 }
  );

  for (const file of entryCandidates.slice(0, 8)) {
    try {
      const content = await fs.readFile(file, 'utf8');
      if (
        /from\s+['"]express['"]/.test(content) ||
        /require\s*\(\s*['"]express['"]\s*\)/.test(content)
      ) {
        const relative = path.relative(rootPath, file).split(path.sep).join('/');
        addSignal(acc, 'Express', 0.15, `import/require in ${relative}`);
        break;
      }
    } catch {
      // ignore
    }
  }
};

const detectNestJs = async (
  rootPath: string,
  nodeDeps: DependencyIndex,
  acc: Accumulator
): Promise<void> => {
  const declared = findDeclaredPackage(nodeDeps, ['@nestjs/core']);
  if (declared) {
    addSignal(acc, 'NestJS', 0.75, `${declared.source}: ${declared.pkg}`);
  }

  const nestCli = await findFirst(rootPath, ['**/nest-cli.json']);
  if (nestCli) {
    addSignal(acc, 'NestJS', 0.15, nestCli);
  }

  const moduleFile = await findFirst(rootPath, [
    '**/app.module.ts',
    '**/app.module.js',
  ]);
  if (moduleFile) {
    addSignal(acc, 'NestJS', 0.1, moduleFile);
  }
};

const detectFlutter = async (
  rootPath: string,
  acc: Accumulator
): Promise<void> => {
  const pubspecPaths = await findFiles('**/pubspec.yaml', {
    cwd: rootPath,
    absolute: true,
    ignore: SCAN_IGNORE_PATTERNS,
    deep: 4,
  });

  for (const absolutePath of pubspecPaths) {
    try {
      const content = await fs.readFile(absolutePath, 'utf8');
      const relative = path
        .relative(rootPath, absolutePath)
        .split(path.sep)
        .join('/');

      // Flutter SDK dependency: `flutter:` under `dependencies:` / environment
      const hasFlutterSdk =
        /(?:^|\n)\s*flutter\s*:/m.test(content) &&
        (/sdk\s*:\s*flutter/i.test(content) ||
          /flutter\s*:\s*\n\s+sdk\s*:\s*flutter/i.test(content));

      if (hasFlutterSdk || /sdk\s*:\s*flutter/i.test(content)) {
        addSignal(acc, 'Flutter', 0.75, `${relative}: flutter SDK`);
      } else if (/flutter/i.test(content)) {
        addSignal(acc, 'Flutter', 0.45, `${relative}: flutter mention`);
      }
    } catch {
      // skip
    }
  }

  const mainDart = await findFirst(rootPath, ['**/lib/main.dart']);
  if (mainDart) {
    addSignal(acc, 'Flutter', 0.1, mainDart);
  }

  const hasAndroid = await fileExistsRelative(rootPath, 'android');
  const hasIos = await fileExistsRelative(rootPath, 'ios');
  if (hasAndroid && hasIos && acc.has('Flutter')) {
    addSignal(acc, 'Flutter', 0.1, 'android/ + ios/ project dirs');
  }
};

/**
 * When a meta-framework is present, demote the underlying UI library so
 * Next.js / Nuxt rank higher than raw React / Vue.
 */
const applyMetaFrameworkDemotion = (acc: Accumulator): void => {
  const next = acc.get('Next.js');
  const react = acc.get('React');
  if (next && react && next.score >= MIN_CONFIDENCE) {
    react.score = clamp(Math.min(react.score, 0.55));
    react.evidence.add('demoted: Next.js is primary');
  }

  const nuxt = acc.get('Nuxt');
  const vue = acc.get('Vue');
  if (nuxt && vue && nuxt.score >= MIN_CONFIDENCE) {
    vue.score = clamp(Math.min(vue.score, 0.55));
    vue.evidence.add('demoted: Nuxt is primary');
  }
};

const toDetections = (acc: Accumulator): FrameworkDetection[] => {
  const results: FrameworkDetection[] = [];

  for (const [name, { score, evidence }] of acc) {
    const confidence = clamp(score);
    if (confidence < MIN_CONFIDENCE) {
      continue;
    }
    results.push({
      name,
      confidence,
      evidence: [...evidence].sort((a, b) => a.localeCompare(b)),
    });
  }

  return results.sort((a, b) => {
    if (b.confidence !== a.confidence) {
      return b.confidence - a.confidence;
    }
    return a.name.localeCompare(b.name);
  });
};

/**
 * Detects supported frameworks (Laravel, CodeIgniter, React, Next.js, Vue,
 * Nuxt, Express, NestJS, Flutter) with per-framework confidence scores.
 */
export const detectFrameworks = async (
  rootPath: string,
  packageJsonPaths: string[],
  composerJsonPaths: string[]
): Promise<FrameworkDetection[]> => {
  const acc: Accumulator = new Map();

  const [nodeDeps, composerPackages] = await Promise.all([
    collectNodeDependencies(rootPath, packageJsonPaths),
    collectComposerPackages(rootPath, composerJsonPaths),
  ]);

  await Promise.all([
    detectLaravel(rootPath, composerPackages, acc),
    detectCodeIgniter(rootPath, composerPackages, acc),
    detectNextJs(rootPath, nodeDeps, acc),
    detectReact(rootPath, nodeDeps, acc),
    detectNuxt(rootPath, nodeDeps, acc),
    detectVue(rootPath, nodeDeps, acc),
    detectExpress(rootPath, nodeDeps, acc),
    detectNestJs(rootPath, nodeDeps, acc),
    detectFlutter(rootPath, acc),
  ]);

  applyMetaFrameworkDemotion(acc);

  return toDetections(acc);
};

import path from 'node:path';
import fs from 'fs-extra';
import { SCAN_IGNORE_PATTERNS } from '../shared/constants/scanIgnore.js';
import { AppError } from '../shared/errors/AppError.js';
import { findFiles } from '../shared/fs/glob.js';
import { toPosixRelative, uniqueSorted } from '../shared/path/posix.js';
import type { DetectedFeature } from '../types/features.js';

/** Minimum confidence required to include a feature in results. */
const MIN_CONFIDENCE = 0.4;

/** Max file bytes to read when extracting route definitions. */
const MAX_ROUTE_FILE_BYTES = 256_000;

type SignalKind =
  | 'route'
  | 'controller'
  | 'service'
  | 'page'
  | 'component'
  | 'folder'
  | 'filename';

type FeatureAccumulator = {
  name: string;
  files: Set<string>;
  routes: Set<string>;
  kinds: Set<SignalKind>;
  score: number;
  evidence: string[];
};

/** Canonical feature definitions with keyword aliases used for matching. */
const FEATURE_CATALOG: Array<{
  name: string;
  description: string;
  aliases: string[];
}> = [
  {
    name: 'Authentication',
    description: 'Sign-in, registration, sessions, and identity management.',
    aliases: [
      'auth',
      'authentication',
      'login',
      'logout',
      'register',
      'registration',
      'signup',
      'signin',
      'signout',
      'oauth',
      'jwt',
      'passport',
      'session',
      'sso',
      'password',
      'credential',
      'credentials',
    ],
  },
  {
    name: 'Users',
    description: 'User accounts, profiles, and account management.',
    aliases: ['user', 'users', 'profile', 'profiles', 'account', 'accounts'],
  },
  {
    name: 'Authorization',
    description: 'Roles, permissions, and access control.',
    aliases: [
      'authorization',
      'permission',
      'permissions',
      'role',
      'roles',
      'rbac',
      'acl',
      'policy',
      'policies',
      'guard',
      'guards',
    ],
  },
  {
    name: 'Payments',
    description: 'Billing, checkout, subscriptions, and payment processing.',
    aliases: [
      'payment',
      'payments',
      'billing',
      'checkout',
      'stripe',
      'paypal',
      'subscription',
      'subscriptions',
      'invoice',
      'invoices',
      'transaction',
      'transactions',
    ],
  },
  {
    name: 'Orders',
    description: 'Order placement, fulfillment, and order history.',
    aliases: ['order', 'orders', 'cart', 'checkout'],
  },
  {
    name: 'Products',
    description: 'Product catalog, inventory, and merchandising.',
    aliases: [
      'product',
      'products',
      'catalog',
      'inventory',
      'sku',
      'shop',
      'store',
      'ecommerce',
      'commerce',
    ],
  },
  {
    name: 'Admin',
    description: 'Administrative dashboards and management tools.',
    aliases: ['admin', 'administrator', 'backoffice', 'dashboard'],
  },
  {
    name: 'Notifications',
    description: 'Email, push, SMS, and in-app notifications.',
    aliases: [
      'notification',
      'notifications',
      'email',
      'mail',
      'mailer',
      'sms',
      'push',
      'newsletter',
    ],
  },
  {
    name: 'File Upload',
    description: 'File uploads, media, and storage handling.',
    aliases: [
      'upload',
      'uploads',
      'media',
      'storage',
      'attachment',
      'attachments',
      'file',
      'files',
      'asset',
      'assets',
    ],
  },
  {
    name: 'Search',
    description: 'Search and filtering capabilities.',
    aliases: ['search', 'elasticsearch', 'algolia', 'filter', 'filters'],
  },
  {
    name: 'Messaging',
    description: 'Chat, messaging, and conversations.',
    aliases: [
      'chat',
      'message',
      'messages',
      'messaging',
      'conversation',
      'conversations',
      'inbox',
    ],
  },
  {
    name: 'Content',
    description: 'CMS content such as posts, articles, and blogs.',
    aliases: [
      'blog',
      'post',
      'posts',
      'article',
      'articles',
      'cms',
      'content',
    ],
  },
  {
    name: 'Comments',
    description: 'Commenting and discussion threads.',
    aliases: ['comment', 'comments', 'discussion', 'discussions', 'reply', 'replies'],
  },
  {
    name: 'Settings',
    description: 'Application and user settings configuration.',
    aliases: ['setting', 'settings', 'preference', 'preferences', 'configuration'],
  },
  {
    name: 'Analytics',
    description: 'Reporting, metrics, and analytics.',
    aliases: [
      'analytics',
      'report',
      'reports',
      'metric',
      'metrics',
      'stats',
      'statistics',
      'tracking',
    ],
  },
  {
    name: 'Webhooks',
    description: 'Outbound/inbound webhook integrations.',
    aliases: ['webhook', 'webhooks', 'callback', 'callbacks'],
  },
  {
    name: 'Teams',
    description: 'Organizations, teams, and multi-tenant structure.',
    aliases: [
      'team',
      'teams',
      'organization',
      'organizations',
      'org',
      'tenant',
      'tenants',
      'workspace',
      'workspaces',
    ],
  },
  {
    name: 'Booking',
    description: 'Reservations, appointments, and scheduling.',
    aliases: [
      'booking',
      'bookings',
      'reservation',
      'reservations',
      'appointment',
      'appointments',
      'schedule',
      'scheduling',
      'calendar',
      'event',
      'events',
    ],
  },
  {
    name: 'Health Check',
    description: 'Service health and readiness endpoints.',
    aliases: ['health', 'healthcheck', 'readiness', 'liveness', 'status'],
  },
];

/** Path / name segments that should not become features by themselves. */
const NOISE_TOKENS = new Set([
  'src',
  'app',
  'apps',
  'lib',
  'libs',
  'shared',
  'common',
  'core',
  'utils',
  'util',
  'helpers',
  'helper',
  'types',
  'type',
  'models',
  'model',
  'dto',
  'dtos',
  'hooks',
  'hook',
  'context',
  'contexts',
  'store',
  'stores',
  'redux',
  'state',
  'public',
  'private',
  'assets',
  'static',
  'styles',
  'style',
  'css',
  'scss',
  'test',
  'tests',
  'spec',
  'specs',
  '__tests__',
  'mock',
  'mocks',
  'fixture',
  'fixtures',
  'vendor',
  'node_modules',
  'dist',
  'build',
  'generated',
  'tmp',
  'temp',
  'index',
  'main',
  'server',
  'client',
  'frontend',
  'backend',
  'web',
  'mobile',
  'http',
  'middleware',
  'middlewares',
  'provider',
  'providers',
  'module',
  'modules',
  'feature',
  'features',
  'component',
  'components',
  'page',
  'pages',
  'layout',
  'layouts',
  'view',
  'views',
  'controller',
  'controllers',
  'service',
  'services',
  'repository',
  'repositories',
  'repo',
  'repos',
  'route',
  'routes',
  'router',
  'routers',
  'api',
  'v1',
  'v2',
  'v3',
  'internal',
  'external',
  'ui',
  'ux',
  'data',
  'domain',
  'infrastructure',
  'application',
  'presentation',
  'interfaces',
  'interface',
  'impl',
  'implementations',
  'config',
  'configs',
  'constant',
  'constants',
  'enum',
  'enums',
  'schema',
  'schemas',
  'validator',
  'validators',
  'validation',
  'error',
  'errors',
  'exception',
  'exceptions',
  'handler',
  'handlers',
  'job',
  'jobs',
  'queue',
  'queues',
  'worker',
  'workers',
  'task',
  'tasks',
  'command',
  'commands',
  'query',
  'queries',
  'action',
  'actions',
  'reducer',
  'reducers',
  'selector',
  'selectors',
  'form',
  'forms',
  'button',
  'buttons',
  'icon',
  'icons',
  'modal',
  'modals',
  'dialog',
  'dialogs',
  'table',
  'tables',
  'list',
  'lists',
  'item',
  'items',
  'card',
  'cards',
  'header',
  'footer',
  'nav',
  'navbar',
  'sidebar',
  'home',
  'about',
  'contact',
  'ts',
  'js',
  'tsx',
  'jsx',
  'php',
  'py',
  'dart',
  'kt',
  'java',
  'go',
  'rb',
  'cs',
]);

const SOURCE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.vue',
  '.svelte',
  '.php',
  '.py',
  '.go',
  '.rb',
  '.java',
  '.kt',
  '.cs',
  '.dart',
]);

const clamp = (value: number): number =>
  Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;

const titleCase = (value: string): string =>
  value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');

/** Split identifiers like AuthController / user-service / auth_login into tokens. */
const tokenize = (raw: string): string[] => {
  const normalized = raw
    .replace(/\.[^.]+$/, '') // drop extension
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .toLowerCase()
    .trim();

  return normalized.split(/\s+/).filter(Boolean);
};

const buildAliasIndex = (): Map<string, { name: string; description: string }> => {
  const index = new Map<string, { name: string; description: string }>();

  for (const feature of FEATURE_CATALOG) {
    for (const alias of feature.aliases) {
      index.set(alias.toLowerCase(), {
        name: feature.name,
        description: feature.description,
      });
    }
  }

  return index;
};

const ALIAS_INDEX = buildAliasIndex();

const resolveFeatureName = (
  token: string
): { name: string; description: string } | null => {
  const key = token.toLowerCase();
  if (NOISE_TOKENS.has(key) || key.length < 2 || /^\d+$/.test(key)) {
    return null;
  }

  const catalog = ALIAS_INDEX.get(key);
  if (catalog) {
    return catalog;
  }

  // Generic feature from a meaningful domain token (e.g. "invoice")
  if (key.length >= 3) {
    return {
      name: titleCase(key),
      description: `Inferred from repository structure around "${key}".`,
    };
  }

  return null;
};

const ensureFeature = (
  acc: Map<string, FeatureAccumulator>,
  name: string,
  description: string
): FeatureAccumulator => {
  const existing = acc.get(name);
  if (existing) {
    return existing;
  }

  const created: FeatureAccumulator = {
    name,
    files: new Set(),
    routes: new Set(),
    kinds: new Set(),
    score: 0,
    evidence: [description],
  };
  acc.set(name, created);
  return created;
};

const addSignal = (
  acc: Map<string, FeatureAccumulator>,
  token: string,
  kind: SignalKind,
  weight: number,
  file?: string,
  route?: string
): void => {
  const resolved = resolveFeatureName(token);
  if (!resolved) {
    return;
  }

  const feature = ensureFeature(acc, resolved.name, resolved.description);
  feature.score = Math.min(1, feature.score + weight);
  feature.kinds.add(kind);

  if (file) {
    feature.files.add(file);
  }
  if (route) {
    feature.routes.add(route);
  }
};

const classifyRelativePath = (
  relativePath: string
): { kinds: SignalKind[]; basename: string; segments: string[] } => {
  const posix = relativePath.split(path.sep).join('/');
  const parts = posix.split('/').filter(Boolean);
  const basename = parts[parts.length - 1] ?? '';
  const dirParts = parts.slice(0, -1).map((p) => p.toLowerCase());
  const kinds = new Set<SignalKind>();

  const lowerBase = basename.toLowerCase();

  if (
    dirParts.some((p) =>
      ['routes', 'route', 'routers', 'router'].includes(p)
    ) ||
    /route|router/.test(lowerBase)
  ) {
    kinds.add('route');
  }

  if (
    dirParts.some((p) => ['controllers', 'controller'].includes(p)) ||
    /controller/.test(lowerBase)
  ) {
    kinds.add('controller');
  }

  if (
    dirParts.some((p) => ['services', 'service'].includes(p)) ||
    /service/.test(lowerBase)
  ) {
    kinds.add('service');
  }

  if (
    dirParts.some((p) => ['pages', 'page', 'views', 'view', 'screens', 'screen'].includes(p)) ||
    /(^|\/)(app|pages)\//.test(posix) ||
    /^page\.(tsx?|jsx?|vue)$/i.test(basename)
  ) {
    kinds.add('page');
  }

  if (
    dirParts.some((p) => ['components', 'component', 'ui', 'widgets'].includes(p)) ||
    /component/.test(lowerBase)
  ) {
    kinds.add('component');
  }

  if (kinds.size === 0) {
    kinds.add('filename');
  }

  return { kinds: [...kinds], basename, segments: parts };
};

const weightForKind = (kind: SignalKind): number => {
  switch (kind) {
    case 'route':
      return 0.22;
    case 'controller':
      return 0.2;
    case 'service':
      return 0.18;
    case 'page':
      return 0.16;
    case 'component':
      return 0.12;
    case 'folder':
      return 0.14;
    case 'filename':
      return 0.1;
    default:
      return 0.08;
  }
};

const ROUTE_PATTERNS: RegExp[] = [
  // Express / Koa style: router.get('/users', ...), app.use('/api/auth', ...)
  /\b(?:app|router|route|fastify|server)\s*\.\s*(?:get|post|put|patch|delete|all|use|options|head)\s*\(\s*['"`]([^'"`]+)['"`]/gi,
  // NestJS: @Controller('users'), @Get('profile')
  /@(?:Controller|Get|Post|Put|Patch|Delete|Options|Head|All)\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/gi,
  // Laravel: Route::get('/login', ...), Route::resource('users', ...)
  /Route\s*::\s*(?:get|post|put|patch|delete|any|match|resource|apiResource|group)\s*\(\s*['"`]([^'"`]+)['"`]/gi,
  // Next.js / generic path literals that look like routes
  /\bpath\s*:\s*['"`](\/[^'"`]+)['"`]/gi,
  /\b(?:href|to|url)\s*[:=]\s*['"`](\/[^'"`]+)['"`]/gi,
];

const extractRoutesFromContent = (content: string): string[] => {
  const routes = new Set<string>();

  for (const pattern of ROUTE_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      const raw = match[1]?.trim();
      if (!raw || raw.length > 200) {
        continue;
      }
      // Skip template-looking noise and asset paths
      if (
        raw.includes('${') ||
        /\.(css|scss|png|jpg|jpeg|gif|svg|ico|woff2?)$/i.test(raw)
      ) {
        continue;
      }
      routes.add(raw.startsWith('/') || raw.includes(':') || raw.includes('*') ? raw : `/${raw}`);
    }
  }

  return [...routes];
};

const tokensFromRoute = (routePath: string): string[] => {
  const cleaned = routePath
    .replace(/^\//, '')
    .replace(/\([^)]*\)/g, '') // Next.js route groups
    .replace(/\[[^\]]*]/g, '') // dynamic segments
    .replace(/\{[^}]*\}/g, '')
    .replace(/:[^/]+/g, '')
    .replace(/\*/g, '');

  return cleaned
    .split('/')
    .flatMap((segment) => tokenize(segment))
    .filter((t) => !NOISE_TOKENS.has(t) && t.length >= 2);
};

const collectCandidateFiles = async (rootPath: string): Promise<string[]> => {
  const patterns = [
    '**/routes/**/*',
    '**/route/**/*',
    '**/routers/**/*',
    '**/router/**/*',
    '**/controllers/**/*',
    '**/controller/**/*',
    '**/services/**/*',
    '**/service/**/*',
    '**/pages/**/*',
    '**/page/**/*',
    '**/views/**/*',
    '**/screens/**/*',
    '**/components/**/*',
    '**/component/**/*',
    '**/features/**/*',
    '**/modules/**/*',
    '**/app/**/page.{ts,tsx,js,jsx}',
    '**/app/**/route.{ts,tsx,js,jsx}',
    '**/app/**/layout.{ts,tsx,js,jsx}',
    '**/*route*.{ts,tsx,js,jsx,php,py}',
    '**/*router*.{ts,tsx,js,jsx,php,py}',
    '**/*controller*.{ts,tsx,js,jsx,php,py,java,kt,cs}',
    '**/*service*.{ts,tsx,js,jsx,php,py,java,kt,cs,go}',
    '**/*.{tsx,jsx,vue,svelte}',
  ];

  const files = await findFiles(patterns, {
    cwd: rootPath,
    absolute: true,
    ignore: SCAN_IGNORE_PATTERNS,
    deep: 12,
    caseSensitiveMatch: false,
  });

  return uniqueSorted(files);
};

const collectFeatureFolders = async (rootPath: string): Promise<string[]> => {
  const dirs = await findFiles(
    [
      '**/features/*',
      '**/modules/*',
      '**/domains/*',
      '**/src/*',
      '**/app/*',
      '**/controllers/*',
      '**/services/*',
      '**/pages/*',
      '**/components/*',
    ],
    {
      cwd: rootPath,
      absolute: true,
      onlyDirectories: true,
      onlyFiles: false,
      ignore: SCAN_IGNORE_PATTERNS,
      deep: 8,
      caseSensitiveMatch: false,
    }
  );

  return uniqueSorted(dirs);
};

const processFileSignals = async (
  rootPath: string,
  absolutePath: string,
  acc: Map<string, FeatureAccumulator>
): Promise<void> => {
  const relative = toPosixRelative(rootPath, absolutePath);
  const ext = path.extname(absolutePath).toLowerCase();
  if (!SOURCE_EXTENSIONS.has(ext) && !relative.includes('/routes/')) {
    return;
  }

  const { kinds, basename, segments } = classifyRelativePath(relative);

  // Folder / path segment signals
  for (const segment of segments.slice(0, -1)) {
    for (const token of tokenize(segment)) {
      addSignal(acc, token, 'folder', weightForKind('folder'), relative);
    }
  }

  // File name signals
  for (const token of tokenize(basename)) {
    for (const kind of kinds) {
      addSignal(acc, token, kind, weightForKind(kind), relative);
    }
  }

  // Next.js / Nuxt file-based routing: derive route from path
  const fileBased = toFileBasedRoute(relative);
  if (fileBased) {
    for (const token of tokensFromRoute(fileBased)) {
      addSignal(acc, token, 'route', weightForKind('route'), relative, fileBased);
    }
  }

  // Route definition extraction for route-like source files
  const shouldParseRoutes =
    kinds.includes('route') ||
    kinds.includes('controller') ||
    /route|router|controller|paths?/i.test(basename) ||
    /\/(routes|routers|controllers)\//i.test(relative);

  if (!shouldParseRoutes) {
    return;
  }

  try {
    const stat = await fs.stat(absolutePath);
    if (stat.size > MAX_ROUTE_FILE_BYTES) {
      return;
    }

    const content = await fs.readFile(absolutePath, 'utf8');
    const routes = extractRoutesFromContent(content);

    for (const route of routes) {
      const tokens = tokensFromRoute(route);
      if (tokens.length === 0) {
        // Still attach route to features already linked to this file
        for (const feature of acc.values()) {
          if (feature.files.has(relative)) {
            feature.routes.add(route);
            feature.kinds.add('route');
            feature.score = Math.min(1, feature.score + 0.05);
          }
        }
        continue;
      }

      for (const token of tokens) {
        addSignal(acc, token, 'route', weightForKind('route'), relative, route);
      }
    }
  } catch {
    // Skip unreadable files
  }
};

/** Convert Next.js app/pages or Nuxt pages paths into a route string. */
const toFileBasedRoute = (relativePath: string): string | null => {
  const posix = relativePath.split(path.sep).join('/');

  const appMatch = posix.match(/(?:^|\/)app\/(.+)\/(?:page|route)\.[^.]+$/i);
  if (appMatch?.[1]) {
    const route =
      '/' +
      appMatch[1]
        .split('/')
        .filter((seg) => !/^\(.*\)$/.test(seg)) // drop route groups
        .join('/');
    return route === '/' ? '/' : route.replace(/\/$/, '');
  }

  const pagesMatch = posix.match(/(?:^|\/)pages\/(.+)\.[^.]+$/i);
  if (pagesMatch?.[1]) {
    const withoutIndex = pagesMatch[1].replace(/\/index$/i, '').replace(/^index$/i, '');
    return `/${withoutIndex}`;
  }

  return null;
};

const processFolderSignals = (
  rootPath: string,
  absoluteDir: string,
  acc: Map<string, FeatureAccumulator>
): void => {
  const relative = toPosixRelative(rootPath, absoluteDir);
  const folderName = path.basename(absoluteDir);

  for (const token of tokenize(folderName)) {
    addSignal(acc, token, 'folder', weightForKind('folder') + 0.05);
  }

  // Parent feature folders like features/auth get a boost
  if (/(^|\/)(features|modules|domains)\//i.test(relative)) {
    for (const token of tokenize(folderName)) {
      addSignal(acc, token, 'folder', 0.12);
    }
  }
};

const finalizeFeatures = (acc: Map<string, FeatureAccumulator>): DetectedFeature[] => {
  const results: DetectedFeature[] = [];

  for (const feature of acc.values()) {
    const diversityBonus = Math.min(0.25, feature.kinds.size * 0.05);
    const fileBonus = Math.min(0.15, feature.files.size * 0.03);
    const routeBonus = feature.routes.size > 0 ? 0.1 : 0;
    const confidence = clamp(feature.score + diversityBonus + fileBonus + routeBonus);

    if (confidence < MIN_CONFIDENCE) {
      continue;
    }

    const kindList = [...feature.kinds].sort().join(', ');
    const description =
      feature.evidence[0] ??
      `Detected from ${kindList || 'repository'} signals.`;

    results.push({
      name: feature.name,
      description,
      confidence,
      files: uniqueSorted(feature.files),
      routes: uniqueSorted(feature.routes),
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
 * Scans an extracted repository and detects application features from
 * routes, controllers, services, pages, components, folders, and file names.
 */
export const scanFeatures = async (rootPath: string): Promise<DetectedFeature[]> => {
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

  const acc: Map<string, FeatureAccumulator> = new Map();

  const [files, folders] = await Promise.all([
    collectCandidateFiles(resolvedRoot),
    collectFeatureFolders(resolvedRoot),
  ]);

  for (const folder of folders) {
    processFolderSignals(resolvedRoot, folder, acc);
  }

  // Bound concurrency lightly without pulling in extra deps
  const concurrency = 16;
  for (let i = 0; i < files.length; i += concurrency) {
    const batch = files.slice(i, i + concurrency);
    await Promise.all(
      batch.map((file) => processFileSignals(resolvedRoot, file, acc))
    );
  }

  return finalizeFeatures(acc);
};

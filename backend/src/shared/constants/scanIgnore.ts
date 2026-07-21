/**
 * Shared fast-glob ignore patterns for repository walks.
 * Superset used by scan, framework detection, and documentation analysis.
 */
export const SCAN_IGNORE = [
  '**/node_modules/**',
  '**/.git/**',
  '**/vendor/**',
  '**/dist/**',
  '**/build/**',
  '**/.next/**',
  '**/.nuxt/**',
  '**/coverage/**',
  '**/__pycache__/**',
  '**/.venv/**',
  '**/venv/**',
  '**/.dart_tool/**',
] as const;

export const SCAN_IGNORE_PATTERNS: string[] = [...SCAN_IGNORE];

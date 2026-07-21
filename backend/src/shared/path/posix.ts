import path from 'node:path';

/** Relative path using POSIX separators (stable for API / AI payloads). */
export const toPosixRelative = (root: string, absolutePath: string): string =>
  path.relative(root, absolutePath).split(path.sep).join('/');

export const uniqueSorted = (values: Iterable<string>): string[] =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b));

import fg from 'fast-glob';

export const findFiles = async (
  patterns: string | string[],
  options?: fg.Options
): Promise<string[]> => {
  return fg(patterns, {
    onlyFiles: true,
    absolute: true,
    ...options,
  });
};

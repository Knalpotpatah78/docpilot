export type HealthCheckId =
  | 'readme'
  | 'license'
  | 'gitignore'
  | 'envExample'
  | 'dockerfile'
  | 'dockerCompose'
  | 'githubActions'
  | 'tests'
  | 'documentation'
  | 'lint';

export type HealthCheckResult = {
  id: HealthCheckId;
  label: string;
  passed: boolean;
  score: number;
  maxScore: number;
  paths: string[];
  details: string;
};

export type RepositoryHealthSummary = {
  passed: number;
  total: number;
  missing: HealthCheckId[];
};

export type RepositoryHealthResult = {
  rootPath: string;
  score: number;
  maxScore: number;
  grade: string;
  checks: Record<HealthCheckId, HealthCheckResult>;
  summary: RepositoryHealthSummary;
};

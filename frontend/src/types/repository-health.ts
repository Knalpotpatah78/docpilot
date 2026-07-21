export type HealthCheckId =
  | "readme"
  | "license"
  | "gitignore"
  | "envExample"
  | "dockerfile"
  | "dockerCompose"
  | "githubActions"
  | "tests"
  | "documentation"
  | "lint";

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

/** Matches backend RepositoryHealthResult. */
export type RepositoryHealthResult = {
  rootPath: string;
  score: number;
  maxScore: number;
  grade: string;
  checks: Record<HealthCheckId, HealthCheckResult>;
  summary: RepositoryHealthSummary;
};

export type RecommendationPriority = "High" | "Medium" | "Low";

export type RecommendationCategory =
  | "Architecture"
  | "Maintainability"
  | "Testing"
  | "Documentation"
  | "Consistency";

export interface Recommendation {
  title: string;
  description: string;
  priority: RecommendationPriority;
  category: RecommendationCategory;
}

import type { Feature } from "@/types/features";
import type { FeatureDocumentationItem } from "@/types/api";
import type {
  HealthCheckId,
  HealthCheckResult,
  Recommendation,
  RecommendationCategory,
  RecommendationPriority,
  RepositoryHealthResult,
} from "@/types/repository-health";

const CHECK_CATEGORY: Record<HealthCheckId, RecommendationCategory> = {
  readme: "Documentation",
  documentation: "Documentation",
  envExample: "Documentation",
  tests: "Testing",
  lint: "Consistency",
  license: "Consistency",
  gitignore: "Consistency",
  dockerfile: "Architecture",
  dockerCompose: "Architecture",
  githubActions: "Maintainability",
};

function priorityForCheck(check: HealthCheckResult): RecommendationPriority {
  if (check.score === 0) return "High";
  if (check.score < check.maxScore / 2) return "Medium";
  return "Low";
}

/** Maps backend feature docs items into Feature card props. */
export function mapFeatureDocumentationItem(
  item: FeatureDocumentationItem,
  fallbackFramework = "Detected",
): Feature {
  return {
    name: item.name,
    description: item.description,
    framework: item.dependencies[0]?.trim() || fallbackFramework,
    confidenceScore: 0.82,
    businessValue: { description: item.business_value },
    mainFiles: item.main_files,
    relatedRoutes: item.related_routes,
    dependencies: item.dependencies,
    futureImprovements: item.future_improvements.map((description) => ({
      description,
    })),
  };
}

export function mapFeatureDocumentationItems(
  items: FeatureDocumentationItem[],
  fallbackFramework?: string,
): Feature[] {
  return items.map((item) =>
    mapFeatureDocumentationItem(item, fallbackFramework),
  );
}

export type RepositoryHealthViewModel = {
  score: number;
  grade: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: Recommendation[];
};

/** Derives UI lists from repository health check results. */
export function toRepositoryHealthViewModel(
  health: RepositoryHealthResult,
): RepositoryHealthViewModel {
  const checks = Object.values(health.checks);

  const strengths = checks
    .filter((check) => check.passed)
    .map((check) => check.details?.trim() || `${check.label} looks healthy.`);

  const weaknesses = checks
    .filter((check) => !check.passed)
    .map(
      (check) =>
        check.details?.trim() || `Missing or incomplete: ${check.label}.`,
    );

  const recommendations: Recommendation[] = checks
    .filter((check) => !check.passed)
    .map((check) => ({
      title: `Improve ${check.label}`,
      description:
        check.details?.trim() ||
        `Add or strengthen ${check.label} to raise the repository health score.`,
      priority: priorityForCheck(check),
      category: CHECK_CATEGORY[check.id],
    }));

  return {
    score: health.score,
    grade: health.grade,
    strengths,
    weaknesses,
    recommendations,
  };
}

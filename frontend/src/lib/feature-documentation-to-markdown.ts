import type { Feature } from "@/types/features";

type FeatureDocumentationMarkdownInput = {
  title: string;
  description: string;
  features: Feature[];
};

function formatConfidence(score: number): string {
  return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}%`;
}

function bulletList(items: string[]): string {
  return items.map((item) => `- \`${item}\``).join("\n");
}

function featureToMarkdown(feature: Feature): string {
  const sections: string[] = [
    `## ${feature.name}`,
    "",
    feature.description,
    "",
    `- **Framework:** ${feature.framework}`,
    `- **Confidence:** ${formatConfidence(feature.confidenceScore)}`,
    "",
    "### Business value",
    "",
    feature.businessValue.description,
  ];

  if (feature.mainFiles.length > 0) {
    sections.push("", "### Main files", "", bulletList(feature.mainFiles));
  }

  if (feature.dependencies.length > 0) {
    sections.push("", "### Dependencies", "", bulletList(feature.dependencies));
  }

  if (feature.relatedRoutes.length > 0) {
    sections.push("", "### Routes", "", bulletList(feature.relatedRoutes));
  }

  if (feature.futureImprovements.length > 0) {
    sections.push(
      "",
      "### Future improvements",
      "",
      feature.futureImprovements.map((item) => `- ${item.description}`).join("\n"),
    );
  }

  return sections.join("\n");
}

/** Serialize feature documentation props into a full markdown document. */
export function featureDocumentationToMarkdown({
  title,
  description,
  features,
}: FeatureDocumentationMarkdownInput): string {
  const parts = [`# ${title}`, "", description];

  if (features.length > 0) {
    parts.push(
      "",
      `_${features.length} feature${features.length === 1 ? "" : "s"} detected_`,
      "",
      "---",
      "",
      features.map(featureToMarkdown).join("\n\n---\n\n"),
    );
  }

  return `${parts.join("\n").trim()}\n`;
}

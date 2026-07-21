import type { AiGenerationMetadata } from "@/types/ai";
import type { Feature } from "@/types/features";

export type HealthCheckResponse = {
  status: "ok" | "degraded" | "error";
  message?: string;
};

export type RepositoryUploadPayload = {
  file?: File;
  repositoryUrl?: string;
};

export type RepositoryUploadResponse = {
  uploadId: string;
  originalName: string;
  filename: string;
  size: number;
  source: "zip" | "repository";
  message?: string;
};

export type GenerateDocumentationPayload = {
  projectId: string;
};

export type DocumentationDocumentFile = {
  name: string;
  path: string;
  content: string;
};

/** Matches backend DocumentationGenerationResult. */
export type AnalyzeDocumentationData = {
  "Project Summary": string;
  README: string;
  "Feature Documentation": string;
  "Installation Guide": string;
  "Tech Stack": string[];
  "Future Improvements": string[];
  documents: {
    outputDir: string;
    files: DocumentationDocumentFile[];
    pdf?: {
      name: string;
      path: string;
    };
  };
  ai: AiGenerationMetadata;
};

export type GenerateDocumentationResponse = {
  projectId: string;
  markdown: string;
  readme: string;
  summary?: string;
  techStack?: string[];
  ai?: AiGenerationMetadata;
};

export type FeatureDocumentationItem = {
  name: string;
  description: string;
  business_value: string;
  main_files: string[];
  related_routes: string[];
  dependencies: string[];
  future_improvements: string[];
};

export type GenerateFeatureDocumentationPayload = {
  projectId: string;
};

export type GenerateFeatureDocumentationResponse = {
  features: Feature[];
};

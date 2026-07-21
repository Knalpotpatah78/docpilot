import type { AxiosRequestConfig } from "axios";

import { mapFeatureDocumentationItems } from "@/lib/analysis-mappers";
import { apiClient } from "@/services/axios";
import type {
  AnalyzeDocumentationData,
  FeatureDocumentationItem,
  GenerateDocumentationPayload,
  GenerateDocumentationResponse,
  GenerateFeatureDocumentationPayload,
  HealthCheckResponse,
  RepositoryUploadPayload,
  RepositoryUploadResponse,
} from "@/types/api";
import type { Feature } from "@/types/features";
import type { RepositoryHealthResult } from "@/types/repository-health";
import type { AiGenerationMetadata } from "@/types/ai";

type ApiSuccessEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export type UploadRepositoryOptions = {
  signal?: AbortSignal;
  onUploadProgress?: AxiosRequestConfig["onUploadProgress"];
  skipErrorToast?: boolean;
};

export type GenerateDocumentationOptions = {
  signal?: AbortSignal;
  skipErrorToast?: boolean;
};

export type AnalysisFollowUpOptions = {
  signal?: AbortSignal;
  skipErrorToast?: boolean;
};

function buildMarkdownFromAnalysis(data: AnalyzeDocumentationData): string {
  const fromFiles = data.documents?.files
    ?.map((file) => file.content.trim())
    .filter(Boolean)
    .join("\n\n---\n\n");

  if (fromFiles) return fromFiles;

  const techStack =
    data["Tech Stack"]?.length > 0
      ? data["Tech Stack"].map((item) => `- ${item}`).join("\n")
      : "- No technologies detected.";

  const futureImprovements =
    data["Future Improvements"]?.length > 0
      ? data["Future Improvements"].map((item) => `- ${item}`).join("\n")
      : "- No suggestions yet.";

  return [
    `# Project Documentation`,
    ``,
    `## Project Summary`,
    ``,
    data["Project Summary"]?.trim() || "No summary available.",
    ``,
    `## README`,
    ``,
    data.README?.trim() || "No README available.",
    ``,
    `## Feature Documentation`,
    ``,
    data["Feature Documentation"]?.trim() || "No feature documentation available.",
    ``,
    `## Installation Guide`,
    ``,
    data["Installation Guide"]?.trim() || "No installation guide available.",
    ``,
    `## Tech Stack`,
    ``,
    techStack,
    ``,
    `## Future Improvements`,
    ``,
    futureImprovements,
  ].join("\n");
}

function resolveReadmeMarkdown(data: AnalyzeDocumentationData): string {
  const fromFile = data.documents?.files?.find(
    (file) => file.name.toLowerCase() === "readme.md",
  )?.content;

  return (fromFile ?? data.README)?.trim() || "No README available.";
}

/** Check backend availability. */
export async function healthCheck(): Promise<HealthCheckResponse> {
  const { data } = await apiClient.get<HealthCheckResponse>("/health");
  return data;
}

/** Upload a ZIP archive and/or connect a GitHub repository. */
export async function uploadRepository(
  payload: RepositoryUploadPayload,
  options: UploadRepositoryOptions = {},
): Promise<RepositoryUploadResponse> {
  const { file, repositoryUrl } = payload;
  const { signal, onUploadProgress, skipErrorToast } = options;

  if (!file && !repositoryUrl) {
    throw new Error("Provide a ZIP file or a repository URL.");
  }

  const formData = new FormData();

  if (file) {
    formData.append("file", file);
  }

  if (repositoryUrl) {
    formData.append("repositoryUrl", repositoryUrl);
  }

  const { data } = await apiClient.post<ApiSuccessEnvelope<RepositoryUploadResponse>>(
    "/api/upload",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      signal,
      onUploadProgress,
      skipErrorToast,
    },
  );

  return {
    ...data.data,
    message: data.message,
  };
}

/** Generate documentation for an uploaded project. */
export async function generateDocumentation(
  payload: GenerateDocumentationPayload,
  options: GenerateDocumentationOptions = {},
): Promise<GenerateDocumentationResponse> {
  const { signal, skipErrorToast } = options;

  const { data } = await apiClient.post<ApiSuccessEnvelope<AnalyzeDocumentationData>>(
    "/api/analyze",
    { uploadId: payload.projectId },
    {
      // Local models can take several minutes on non-trivial repositories.
      timeout: 600_000,
      signal,
      skipErrorToast,
    },
  );

  return {
    projectId: payload.projectId,
    markdown: buildMarkdownFromAnalysis(data.data),
    readme: resolveReadmeMarkdown(data.data),
    summary: data.data["Project Summary"],
    techStack: data.data["Tech Stack"],
    ai: data.data.ai,
  };
}

/** Analyze repository health for an uploaded project. */
export async function fetchRepositoryHealth(
  uploadId: string,
  options: AnalysisFollowUpOptions = {},
): Promise<RepositoryHealthResult> {
  const { signal, skipErrorToast } = options;

  const { data } = await apiClient.post<ApiSuccessEnvelope<RepositoryHealthResult>>(
    "/api/repository-health",
    { uploadId },
    {
      timeout: 120_000,
      signal,
      skipErrorToast,
    },
  );

  return data.data;
}

export type FeatureDocumentationApiResult = {
  features: Feature[];
  raw: FeatureDocumentationItem[];
  ai?: AiGenerationMetadata;
};

/** Generate feature documentation for an uploaded project. */
export async function generateFeatureDocumentation(
  payload: GenerateFeatureDocumentationPayload,
  options: AnalysisFollowUpOptions = {},
): Promise<FeatureDocumentationApiResult> {
  const { signal, skipErrorToast } = options;

  const { data } = await apiClient.post<{
    success: boolean;
    features: FeatureDocumentationItem[];
    ai?: AiGenerationMetadata;
  }>(
    "/api/documentation/features",
    { uploadId: payload.projectId },
    {
      timeout: 600_000,
      signal,
      skipErrorToast,
    },
  );

  return {
    features: mapFeatureDocumentationItems(data.features),
    raw: data.features,
    ai: data.ai,
  };
}

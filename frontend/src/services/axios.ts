import axios from "axios";
import { toast } from "sonner";

declare module "axios" {
  export interface AxiosRequestConfig {
    skipErrorToast?: boolean;
  }
}

const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!baseURL) {
  console.warn(
    "NEXT_PUBLIC_API_BASE_URL is not set. API requests will use a relative URL.",
  );
}

export const apiClient = axios.create({
  baseURL,
  headers: {
    Accept: "application/json",
  },
  // Local Ollama analysis regularly exceeds 2 minutes on larger repos.
  timeout: 600_000,
});

export function getApiErrorMessage(error: unknown): string {
  if (axios.isCancel(error)) {
    return "Upload cancelled.";
  }

  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : "Something went wrong.";
  }

  const data = error.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["message", "error", "detail"] as const) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }

  if (error.code === "ECONNABORTED") {
    return "The request timed out while the AI was still working. Try a smaller ZIP or wait and submit again.";
  }

  if (!error.response) {
    return "Unable to reach the server. Check your connection and try again.";
  }

  return error.message || "Something went wrong.";
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!axios.isCancel(error) && !error.config?.skipErrorToast) {
      toast.error("API error", {
        description: getApiErrorMessage(error),
      });
    }
    return Promise.reject(error);
  },
);

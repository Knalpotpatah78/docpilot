"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import { Check, FileText, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  githubRepositoryUrl,
  RepositoryInput,
} from "@/components/upload/repository-input";
import { uploadRepository } from "@/services/api";
import { getApiErrorMessage } from "@/services/axios";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type UploadFormValues = {
  file: File | null;
  repositoryUrl: string;
};

function isZipFile(file: File) {
  return file.name.toLowerCase().endsWith(".zip");
}

type ProjectUploadProps = {
  onAnalysisStart: (uploadId: string) => void;
};

export function ProjectUpload({ onAnalysisStart }: ProjectUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isSubmittingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const {
    handleSubmit,
    register,
    setError,
    setValue,
    clearErrors,
    watch,
    formState: { errors },
  } = useForm<UploadFormValues>({
    defaultValues: { file: null, repositoryUrl: "" },
  });
  const file = watch("file");

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  function selectFile(nextFile: File | undefined) {
    if (isUploading || isSubmittingRef.current) return;
    if (!nextFile) return;

    if (!isZipFile(nextFile)) {
      const message = "Please choose a ZIP archive.";
      setError("file", { message });
      toast.error("Upload failed", { description: message });
      return;
    }

    if (nextFile.size > MAX_FILE_SIZE) {
      const message = "The ZIP archive must be 50 MB or smaller.";
      setError("file", { message });
      toast.error("Upload failed", { description: message });
      return;
    }

    clearErrors("file");
    setNetworkError(null);
    setProgress(0);
    setValue("file", nextFile, { shouldDirty: true });
  }

  function removeFile() {
    if (isUploading || isSubmittingRef.current) return;

    setNetworkError(null);
    setProgress(0);
    clearErrors("file");
    setValue("file", null, { shouldDirty: true });
    if (inputRef.current) inputRef.current.value = "";
  }

  async function onSubmit(values: UploadFormValues) {
    if (isSubmittingRef.current || isUploading) return;

    const repositoryUrl = values.repositoryUrl.trim();
    if (!values.file && !repositoryUrl) {
      const message = "Choose a ZIP archive or enter a GitHub repository URL.";
      setError("file", { message });
      toast.error("Upload failed", { description: message });
      return;
    }

    isSubmittingRef.current = true;
    setIsUploading(true);
    setProgress(values.file ? 0 : 10);
    setNetworkError(null);
    clearErrors("file");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const uploaded = await uploadRepository(
        {
          file: values.file ?? undefined,
          repositoryUrl: repositoryUrl || undefined,
        },
        {
          signal: controller.signal,
          skipErrorToast: true,
          onUploadProgress: (event) => {
            if (!event.total) return;
            const nextProgress = Math.min(
              Math.round((event.loaded / event.total) * 100),
              99,
            );
            setProgress(nextProgress);
          },
        },
      );

      setProgress(100);
      toast.success("Upload successful", {
        description: "Project uploaded and ready to analyze.",
      });
      onAnalysisStart(uploaded.uploadId);
    } catch (error) {
      if (axios.isCancel(error)) return;

      const message = getApiErrorMessage(error);
      setProgress(0);
      setNetworkError(message);
      toast.error("Upload failed", { description: message });
    } finally {
      isSubmittingRef.current = false;
      abortControllerRef.current = null;
      setIsUploading(false);
    }
  }

  return (
    <form
      className="surface-card mt-9 w-full p-4 sm:mt-11 sm:p-7"
      onSubmit={handleSubmit(onSubmit)}
    >
      {file ? (
        <div className="animate-fade-up rounded-xl border border-violet-400/20 bg-violet-500/[0.07] p-4 sm:p-5">
          <div className="flex items-start gap-3.5">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
              {isUploading ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <FileText className="size-5" />
              )}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="truncate text-sm font-semibold tracking-tight text-zinc-100">
                {file.name}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {(file.size / 1024 / 1024).toFixed(1)} MB ZIP archive
              </p>
            </div>
            <Button
              aria-label="Remove selected file"
              disabled={isUploading}
              onClick={removeFile}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <X />
            </Button>
          </div>
          {(isUploading || progress === 100) && (
            <div className="mt-5">
              <div className="mb-2 flex justify-between text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {isUploading ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : null}
                  {progress === 100 ? "Upload complete" : "Uploading project"}
                </span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-violet-300 transition-all duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <label
          className={`group flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed px-4 text-center transition-all duration-300 sm:min-h-48 sm:px-6 ${
            isUploading
              ? "pointer-events-none cursor-not-allowed border-white/10 bg-white/[0.02] opacity-50"
              : isDragging
                ? "cursor-pointer border-violet-400 bg-violet-500/[0.1] shadow-[inset_0_0_40px_rgb(124_58_237/0.08)]"
                : "cursor-pointer border-white/12 bg-white/[0.02] hover:border-violet-400/45 hover:bg-violet-500/[0.05]"
          }`}
          onDragEnter={() => {
            if (!isUploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            if (isUploading) return;
            selectFile(event.dataTransfer.files[0]);
          }}
        >
          <input
            accept=".zip,application/zip"
            className="sr-only"
            disabled={isUploading}
            onChange={(event) => selectFile(event.target.files?.[0])}
            ref={inputRef}
            type="file"
          />
          <span className="grid size-12 place-items-center rounded-2xl bg-violet-500/12 text-violet-300 shadow-[0_8px_24px_rgb(91_33_182/0.15)] transition-all duration-300 group-hover:-translate-y-1 group-hover:bg-violet-500/18 group-hover:shadow-[0_12px_28px_rgb(91_33_182/0.25)]">
            <Upload className="size-5" />
          </span>
          <span className="mt-5 text-sm font-semibold tracking-tight text-zinc-100">
            Upload a ZIP archive
          </span>
          <span className="mt-1.5 max-w-[18rem] text-xs leading-5 text-zinc-500 sm:max-w-none">
            Drop your project here or browse files · 50 MB maximum
          </span>
        </label>
      )}
      {errors.file && (
        <p className="animate-fade-up mt-2.5 text-xs text-rose-400" role="alert">
          {errors.file.message}
        </p>
      )}

      <div className="my-6 flex items-center gap-4">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <span className="text-[11px] font-semibold tracking-[0.18em] text-zinc-600 uppercase">
          or
        </span>
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <RepositoryInput
        disabled={isUploading}
        error={errors.repositoryUrl?.message}
        registration={register("repositoryUrl", {
          validate: (value) =>
            !value.trim() ||
            githubRepositoryUrl.test(value.trim()) ||
            "Enter a valid GitHub repository URL.",
        })}
      />

      {networkError && (
        <p className="animate-fade-up mt-4 text-xs text-rose-400" role="alert">
          {networkError}
        </p>
      )}

      <Button
        className="mt-6 h-11 w-full rounded-xl bg-violet-500 text-sm font-semibold text-white shadow-[0_8px_24px_rgb(91_33_182/0.35)] transition-all duration-300 hover:bg-violet-400 hover:shadow-[0_12px_32px_rgb(91_33_182/0.45)]"
        disabled={isUploading}
        size="lg"
        type="submit"
      >
        {isUploading ? (
          <Loader2 className="animate-spin" data-icon="inline-start" />
        ) : progress === 100 ? (
          <Check data-icon="inline-start" />
        ) : null}
        {isUploading
          ? "Uploading project..."
          : progress === 100
            ? "Ready to analyze"
            : "Analyze project"}
      </Button>
    </form>
  );
}

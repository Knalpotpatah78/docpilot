"use client";

import { FolderGit2 } from "lucide-react";
import type { UseFormRegisterReturn } from "react-hook-form";

const githubRepositoryUrl =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/;

export { githubRepositoryUrl };

type RepositoryInputProps = {
  disabled?: boolean;
  error?: string;
  registration: UseFormRegisterReturn;
};

export function RepositoryInput({
  disabled = false,
  error,
  registration,
}: RepositoryInputProps) {
  return (
    <label className="block">
      <span className="mb-2.5 block text-xs font-semibold tracking-tight text-zinc-400">
        GitHub repository
      </span>
      <span
        className={`flex h-11 items-center gap-3 rounded-xl border bg-black/25 px-3.5 transition-all duration-200 focus-within:ring-2 ${
          error
            ? "border-rose-400/70 focus-within:ring-rose-400/15"
            : "border-white/[0.08] focus-within:border-violet-400/55 focus-within:bg-black/30 focus-within:ring-violet-400/15"
        } ${disabled ? "pointer-events-none opacity-50" : ""}`}
      >
        <FolderGit2 className="size-4 shrink-0 text-zinc-500 transition-colors duration-200 peer-focus:text-violet-300" />
        <input
          aria-invalid={Boolean(error)}
          className="min-w-0 flex-1 bg-transparent text-sm tracking-tight text-zinc-100 outline-none placeholder:text-zinc-600 disabled:cursor-not-allowed"
          disabled={disabled}
          placeholder="https://github.com/owner/repository"
          inputMode="url"
          type="text"
          {...registration}
        />
      </span>
      {error && (
        <p className="animate-fade-up mt-2 text-xs text-rose-400" role="alert">
          {error}
        </p>
      )}
    </label>
  );
}

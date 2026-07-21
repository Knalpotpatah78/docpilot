import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs-extra';
import { paths } from '../config/paths.js';
import { AppError } from '../shared/errors/AppError.js';

const GITHUB_REPO_URL =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/;

export type DownloadedGithubRepository = {
  uploadId: string;
  originalName: string;
  filename: string;
  size: number;
  owner: string;
  repo: string;
};

export const parseGithubRepositoryUrl = (
  repositoryUrl: string
): { owner: string; repo: string } => {
  const match = GITHUB_REPO_URL.exec(repositoryUrl.trim());

  if (!match) {
    throw new AppError(
      'Enter a valid GitHub repository URL (https://github.com/owner/repository).',
      400
    );
  }

  const owner = match[1];
  const rawRepo = match[2];

  if (!owner || !rawRepo) {
    throw new AppError(
      'Enter a valid GitHub repository URL (https://github.com/owner/repository).',
      400
    );
  }

  return { owner, repo: rawRepo.replace(/\.git$/i, '') };
};

/**
 * Downloads a public GitHub repository as a ZIP via the GitHub zipball API
 * and stores it in the uploads directory.
 */
export const downloadGithubRepositoryZip = async (
  repositoryUrl: string
): Promise<DownloadedGithubRepository> => {
  const { owner, repo } = parseGithubRepositoryUrl(repositoryUrl);
  const uploadId = uuidv4();
  const filename = `${uploadId}.zip`;
  const destination = path.join(paths.uploadDir, filename);

  await fs.ensureDir(paths.uploadDir);

  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/zipball`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'DocPilot-AI',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      redirect: 'follow',
    }
  );

  if (response.status === 404) {
    throw new AppError(
      'GitHub repository not found. Check the URL or ensure the repository is public.',
      404
    );
  }

  if (response.status === 403) {
    throw new AppError(
      'GitHub rate limit exceeded or access denied. Try again later.',
      429
    );
  }

  if (!response.ok || !response.body) {
    throw new AppError(
      `Failed to download GitHub repository (HTTP ${response.status}).`,
      502
    );
  }

  try {
    const nodeStream = Readable.fromWeb(
      response.body as import('node:stream/web').ReadableStream
    );
    await pipeline(nodeStream, createWriteStream(destination));
  } catch (error) {
    await fs.remove(destination).catch(() => undefined);
    throw new AppError(
      error instanceof Error
        ? `Failed to save GitHub repository: ${error.message}`
        : 'Failed to save GitHub repository.',
      502
    );
  }

  const stats = await fs.stat(destination);

  if (stats.size === 0) {
    await fs.remove(destination).catch(() => undefined);
    throw new AppError('Downloaded GitHub repository was empty.', 502);
  }

  return {
    uploadId,
    originalName: `${repo}.zip`,
    filename,
    size: stats.size,
    owner,
    repo,
  };
};

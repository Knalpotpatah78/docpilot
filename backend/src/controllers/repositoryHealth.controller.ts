import type { Request, Response } from 'express';
import { analyzeRepositoryHealth } from '../services/repositoryHealthAnalyzer.service.js';
import { withExtractedZip } from '../services/zipExtraction.service.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import { assertLocalPathEndpointsEnabled } from '../shared/http/localPathGuard.js';
import { sendSuccess } from '../shared/http/sendSuccess.js';
import { resolveUploadZipPath } from '../shared/path/uploadArtifacts.js';
import type { RepositoryHealthResult } from '../types/repositoryHealth.js';
import {
  parseRequest,
  repositoryPathBodySchema,
  uploadIdBodySchema,
} from '../validation/requestSchemas.js';

/**
 * POST /api/repository-health
 * Body: { uploadId: string }
 */
export const analyzeUploadedRepositoryHealth = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdBodySchema, req.body);
    const zipPath = await resolveUploadZipPath(uploadId);

    const data = await withExtractedZip(zipPath, async ({ extractDir }) =>
      analyzeRepositoryHealth(extractDir)
    );

    sendSuccess<RepositoryHealthResult>(res, data, {
      message: 'Repository health analyzed successfully',
    });
  }
);

/**
 * POST /api/repository-health/path
 * Body: { path: string }
 */
export const analyzeRepositoryHealthPath = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    assertLocalPathEndpointsEnabled('repository health analysis');

    const { path: repositoryPath } = parseRequest(
      repositoryPathBodySchema,
      req.body
    );

    const data = await analyzeRepositoryHealth(repositoryPath);

    sendSuccess<RepositoryHealthResult>(res, data, {
      message: 'Repository health analyzed successfully',
    });
  }
);

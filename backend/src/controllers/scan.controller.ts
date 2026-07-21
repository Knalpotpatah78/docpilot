import type { Request, Response } from 'express';
import { scanRepository } from '../services/repositoryScanner.service.js';
import { withExtractedZip } from '../services/zipExtraction.service.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import { assertLocalPathEndpointsEnabled } from '../shared/http/localPathGuard.js';
import { sendSuccess } from '../shared/http/sendSuccess.js';
import { resolveUploadZipPath } from '../shared/path/uploadArtifacts.js';
import type { RepositoryScanResult } from '../types/scan.js';
import {
  parseRequest,
  repositoryPathBodySchema,
  uploadIdBodySchema,
} from '../validation/requestSchemas.js';

/**
 * POST /api/scan
 * Body: { uploadId: string }
 *
 * Extracts the previously uploaded ZIP, scans the repository, and returns
 * structured detection results.
 */
export const scanUploadedRepository = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdBodySchema, req.body);
    const zipPath = await resolveUploadZipPath(uploadId);

    const data = await withExtractedZip(zipPath, async ({ extractDir }) =>
      scanRepository(extractDir)
    );

    sendSuccess<RepositoryScanResult>(res, data, {
      message: 'Repository scanned successfully',
    });
  }
);

/**
 * POST /api/scan/path
 * Body: { path: string }
 *
 * Scans an existing directory on disk (useful for local/dev tooling).
 */
export const scanRepositoryPath = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    assertLocalPathEndpointsEnabled('scanning');

    const { path: repositoryPath } = parseRequest(
      repositoryPathBodySchema,
      req.body
    );

    const data = await scanRepository(repositoryPath);

    sendSuccess<RepositoryScanResult>(res, data, {
      message: 'Repository scanned successfully',
    });
  }
);

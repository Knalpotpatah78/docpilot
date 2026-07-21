import type { Request, Response } from 'express';
import { scanFeatures } from '../services/featureScanner.service.js';
import { withExtractedZip } from '../services/zipExtraction.service.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import { assertLocalPathEndpointsEnabled } from '../shared/http/localPathGuard.js';
import { sendSuccess } from '../shared/http/sendSuccess.js';
import { resolveUploadZipPath } from '../shared/path/uploadArtifacts.js';
import type { DetectedFeature } from '../types/features.js';
import {
  parseRequest,
  repositoryPathBodySchema,
  uploadIdBodySchema,
} from '../validation/requestSchemas.js';

/**
 * POST /api/features
 * Body: { uploadId: string }
 *
 * Extracts the previously uploaded ZIP, scans for application features, and
 * returns structured detection results.
 */
export const scanUploadedFeatures = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdBodySchema, req.body);
    const zipPath = await resolveUploadZipPath(uploadId);

    const data = await withExtractedZip(zipPath, async ({ extractDir }) =>
      scanFeatures(extractDir)
    );

    sendSuccess<DetectedFeature[]>(res, data, {
      message: 'Features scanned successfully',
    });
  }
);

/**
 * POST /api/features/path
 * Body: { path: string }
 *
 * Scans an existing directory on disk for application features (local/dev).
 */
export const scanFeaturesPath = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    assertLocalPathEndpointsEnabled('feature scanning');

    const { path: repositoryPath } = parseRequest(
      repositoryPathBodySchema,
      req.body
    );

    const data = await scanFeatures(repositoryPath);

    sendSuccess<DetectedFeature[]>(res, data, {
      message: 'Features scanned successfully',
    });
  }
);

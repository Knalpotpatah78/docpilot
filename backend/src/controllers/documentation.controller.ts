import type { Request, Response } from 'express';
import { generateFeatureDocumentationFromScan } from '../services/featureDocumentation.service.js';
import { scanRepository } from '../services/repositoryScanner.service.js';
import { withExtractedZip } from '../services/zipExtraction.service.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import { resolveUploadZipPath } from '../shared/path/uploadArtifacts.js';
import {
  parseRequest,
  uploadIdBodySchema,
} from '../validation/requestSchemas.js';

/**
 * POST /api/documentation/features
 * Body: { uploadId: string }
 *
 * Extracts the uploaded ZIP, scans the repository, and returns AI-generated
 * feature documentation.
 */
export const documentUploadedFeatures = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdBodySchema, req.body);
    const zipPath = await resolveUploadZipPath(uploadId);

    const { response, metadata } = await withExtractedZip(zipPath, async ({ extractDir }) => {
      const scan = await scanRepository(extractDir);
      return generateFeatureDocumentationFromScan(scan);
    });

    res.status(200).json({
      success: true,
      features: response.features,
      ai: metadata,
    });
  }
);

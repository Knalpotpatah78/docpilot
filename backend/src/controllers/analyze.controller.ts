import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { analyzeRepositoryDocumentation } from '../services/documentationAnalysis.service.js';
import { resolveGeneratedPdfPath } from '../services/download.service.js';
import { PDF_DOCUMENT_FILE_NAME } from '../services/pdfExport.service.js';
import { withExtractedZip } from '../services/zipExtraction.service.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import { assertLocalPathEndpointsEnabled } from '../shared/http/localPathGuard.js';
import { sendSuccess } from '../shared/http/sendSuccess.js';
import { resolveUploadZipPath } from '../shared/path/uploadArtifacts.js';
import type { DocumentationGenerationResult } from '../types/documentation.js';
import {
  parseRequest,
  repositoryPathBodySchema,
  uploadIdBodySchema,
  uploadIdParamSchema,
} from '../validation/requestSchemas.js';

/**
 * POST /api/analyze
 * Body: { uploadId: string }
 *
 * Scans the uploaded repository, generates documentation, and writes
 * markdown files plus documentation.pdf.
 */
export const analyzeUploadedRepository = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdBodySchema, req.body);
    const zipPath = await resolveUploadZipPath(uploadId);

    const data = await withExtractedZip(zipPath, async ({ extractDir }) =>
      analyzeRepositoryDocumentation(extractDir, { outputId: uploadId })
    );

    sendSuccess<DocumentationGenerationResult>(res, data, {
      message: 'Repository documentation generated successfully',
    });
  }
);

/**
 * POST /api/analyze/path
 * Body: { path: string }
 *
 * Analyzes an on-disk repository directory (local/dev tooling) and writes
 * markdown documents and a PDF under the generated docs directory.
 */
export const analyzeRepositoryPath = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    assertLocalPathEndpointsEnabled('analysis');

    const { path: repositoryPath } = parseRequest(
      repositoryPathBodySchema,
      req.body
    );

    const data = await analyzeRepositoryDocumentation(repositoryPath, {
      outputId: randomUUID(),
    });

    sendSuccess<DocumentationGenerationResult>(res, data, {
      message: 'Repository documentation generated successfully',
    });
  }
);

/**
 * GET /api/analyze/:uploadId/pdf
 *
 * Downloads the previously generated documentation.pdf for an upload.
 */
export const downloadDocumentationPdf = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdParamSchema, req.params);
    const pdfPath = await resolveGeneratedPdfPath(uploadId);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${PDF_DOCUMENT_FILE_NAME}"`
    );
    res.sendFile(pdfPath);
  }
);

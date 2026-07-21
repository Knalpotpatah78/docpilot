import type { Request, Response } from 'express';
import {
  cleanupGeneratedFile,
  README_DOCUMENT_FILE_NAME,
  resolveGeneratedPdfPath,
  resolveGeneratedReadmePath,
} from '../services/download.service.js';
import { PDF_DOCUMENT_FILE_NAME } from '../services/pdfExport.service.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import {
  parseRequest,
  uploadIdQuerySchema,
} from '../validation/requestSchemas.js';

const sendGeneratedFile = (
  res: Response,
  filePath: string,
  downloadName: string,
  contentType: string
): void => {
  res.setHeader('Content-Type', contentType);
  res.download(filePath, downloadName, (err) => {
    if (err) {
      return;
    }

    void cleanupGeneratedFile(filePath).catch(() => {
      // Download already succeeded; cleanup failure should not fail the request.
    });
  });
};

/**
 * GET /api/download/readme?uploadId=
 *
 * Downloads the previously generated README.md, then deletes it.
 */
export const downloadReadme = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdQuerySchema, req.query);
    const filePath = await resolveGeneratedReadmePath(uploadId);

    sendGeneratedFile(
      res,
      filePath,
      README_DOCUMENT_FILE_NAME,
      'text/markdown; charset=utf-8'
    );
  }
);

/**
 * GET /api/download/pdf?uploadId=
 *
 * Downloads the previously generated documentation.pdf, then deletes it.
 */
export const downloadPdf = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { uploadId } = parseRequest(uploadIdQuerySchema, req.query);
    const filePath = await resolveGeneratedPdfPath(uploadId);

    sendGeneratedFile(
      res,
      filePath,
      PDF_DOCUMENT_FILE_NAME,
      'application/pdf'
    );
  }
);

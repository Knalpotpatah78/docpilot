import path from 'node:path';
import type { Request, Response } from 'express';
import { downloadGithubRepositoryZip } from '../services/githubRepository.service.js';
import { AppError } from '../shared/errors/AppError.js';
import { asyncHandler } from '../shared/http/asyncHandler.js';
import { sendSuccess } from '../shared/http/sendSuccess.js';

export type UploadResult = {
  uploadId: string;
  originalName: string;
  filename: string;
  size: number;
  source: 'zip' | 'repository';
};

export const uploadFile = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (req.file) {
      const uploadId = path.parse(req.file.filename).name;

      sendSuccess<UploadResult>(
        res,
        {
          uploadId,
          originalName: req.file.originalname,
          filename: req.file.filename,
          size: req.file.size,
          source: 'zip',
        },
        {
          status: 201,
          message: 'File uploaded successfully',
        }
      );
      return;
    }

    const repositoryUrl =
      typeof req.body?.repositoryUrl === 'string'
        ? req.body.repositoryUrl.trim()
        : '';

    if (!repositoryUrl) {
      throw new AppError(
        'Provide a ZIP file or a GitHub repository URL.',
        400
      );
    }

    const downloaded = await downloadGithubRepositoryZip(repositoryUrl);

    sendSuccess<UploadResult>(
      res,
      {
        uploadId: downloaded.uploadId,
        originalName: downloaded.originalName,
        filename: downloaded.filename,
        size: downloaded.size,
        source: 'repository',
      },
      {
        status: 201,
        message: 'GitHub repository downloaded successfully',
      }
    );
  }
);

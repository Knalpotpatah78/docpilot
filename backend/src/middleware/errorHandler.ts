import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { AppError } from '../shared/errors/AppError.js';
import { env } from '../config/env.js';
import type { ApiErrorResponse } from '../types/api.js';

export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

const resolveError = (
  err: unknown
): { statusCode: number; message: string; isOperational: boolean } => {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      isOperational: err.isOperational,
    };
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = Math.round(env.maxUploadSizeBytes / (1024 * 1024));
      return {
        statusCode: 400,
        message: `File too large. Maximum upload size is ${maxMb}MB`,
        isOperational: true,
      };
    }

    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return {
        statusCode: 400,
        message: 'Unexpected file field. Use the "file" field name.',
        isOperational: true,
      };
    }

    return {
      statusCode: 400,
      message: `Upload failed: ${err.message}`,
      isOperational: true,
    };
  }

  return {
    statusCode: 500,
    message: 'Internal server error',
    isOperational: false,
  };
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const { statusCode, message, isOperational } = resolveError(err);

  if (!isOperational || statusCode >= 500) {
    console.error(err);
  }

  const body: ApiErrorResponse = {
    success: false,
    message,
  };

  if (env.isDevelopment && err instanceof Error && err.stack) {
    body.errors = { stack: err.stack };
  }

  res.status(statusCode).json(body);
};

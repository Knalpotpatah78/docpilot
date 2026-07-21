import type { Response } from 'express';
import type { ApiSuccessResponse } from '../../types/api.js';

export const sendSuccess = <T>(
  res: Response,
  data: T,
  options?: { status?: number; message?: string }
): void => {
  const status = options?.status ?? 200;
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
  };

  if (options?.message) {
    body.message = options.message;
  }

  res.status(status).json(body);
};

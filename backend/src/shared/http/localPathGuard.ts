import { env } from '../../config/env.js';
import { AppError } from '../errors/AppError.js';

export const assertLocalPathEndpointsEnabled = (action = 'scanning'): void => {
  if (!env.allowLocalPathEndpoints) {
    throw new AppError(
      `Local path ${action} is disabled. Set ALLOW_LOCAL_PATH_ENDPOINTS=true to enable.`,
      403
    );
  }
};

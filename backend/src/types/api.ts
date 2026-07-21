export type ApiSuccessResponse<T> = {
  success: true;
  data: T;
  message?: string;
};

export type ApiErrorResponse = {
  success: false;
  message: string;
  errors?: { stack?: string } | unknown;
};

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export const ErrorCode = {
  BAD_REQUEST: 'BAD_REQUEST',
  ROW_ALREADY_EXISTS: 'ROW_ALREADY_EXISTS',
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** The body of every error response, whatever threw it (see `QuizzemExceptionFilter`). */
export type ApiErrorBody = {
  statusCode: number;
  code: ErrorCode;
  message: string;
  field?: string;
};

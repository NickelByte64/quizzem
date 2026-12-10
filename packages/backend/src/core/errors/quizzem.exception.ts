import { HttpException, HttpStatus } from '@nestjs/common';
import { ApiErrorBody, ErrorCode } from '~/core/errors/error-codes.js';

export class QuizzemException extends HttpException {
  constructor(
    status: HttpStatus,
    code: ErrorCode,
    message: string,
    field?: string,
  ) {
    super(
      { statusCode: status, code, message, field } satisfies ApiErrorBody,
      status,
    );
  }
}

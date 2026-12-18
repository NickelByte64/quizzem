import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';

@Injectable()
export class ErrorsService {
  invalid(
    message: string,
    field: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    code: ErrorCode = ErrorCode.VALIDATION_FAILED,
  ): QuizzemException {
    return new QuizzemException(status, code, message, field);
  }
}

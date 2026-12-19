import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';

@Injectable()
export class ErrorsService {
  invalid: ErrorFactory = (message, field) => {
    return new QuizzemException(
      HttpStatus.BAD_REQUEST,
      ErrorCode.VALIDATION_FAILED,
      message,
      field,
    );
  };

  notFound: ErrorFactory = (message, field) => {
    return new QuizzemException(
      HttpStatus.NOT_FOUND,
      ErrorCode.NOT_FOUND,
      message,
      field,
    );
  };
}

type ErrorFactory = (message: string, field?: string) => QuizzemException;

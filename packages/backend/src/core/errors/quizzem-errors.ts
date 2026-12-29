import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';

/** The errors our own code throws at clients. */
export const QuizzemErrors = {
  invalid: (message: string, field?: string): QuizzemException =>
    new QuizzemException(
      HttpStatus.BAD_REQUEST,
      ErrorCode.VALIDATION_FAILED,
      message,
      field,
    ),

  unauthorized: (message: string): QuizzemException =>
    new QuizzemException(
      HttpStatus.UNAUTHORIZED,
      ErrorCode.UNAUTHORIZED,
      message,
    ),

  notFound: (message: string, field?: string): QuizzemException =>
    new QuizzemException(
      HttpStatus.NOT_FOUND,
      ErrorCode.NOT_FOUND,
      message,
      field,
    ),

  alreadyExists: (message: string, field?: string): QuizzemException =>
    new QuizzemException(
      HttpStatus.CONFLICT,
      ErrorCode.ROW_ALREADY_EXISTS,
      message,
      field,
    ),

  tooManyRequests: (message: string): QuizzemException =>
    new QuizzemException(
      HttpStatus.TOO_MANY_REQUESTS,
      ErrorCode.TOO_MANY_REQUESTS,
      message,
    ),
} as const;

import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { type Response } from 'express';
import { type ApiErrorBody, ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';

/** Codes for the statuses Nest and its libraries throw on their own. */
const CODES_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TOO_MANY_REQUESTS,
};

const INTERNAL_MESSAGE = 'Something went wrong.';

/**
 * Turns every error into an `ApiErrorBody`, so clients only ever see one shape.
 * Errors that are not meant for the client are logged and answered with a 500.
 */
@Catch()
export class QuizzemExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(QuizzemExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toBody(exception);
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(body.statusCode)
      .json(body);
  }

  private toBody(exception: unknown): ApiErrorBody {
    if (exception instanceof QuizzemException) {
      return exception.getResponse() as ApiErrorBody;
    }

    // Nest's own exceptions, e.g. an unknown route or a guard returning false
    if (exception instanceof HttpException) {
      return this.fromStatus(
        exception.getStatus(),
        exception.message,
        exception,
      );
    }

    // errors from Express middleware such as the JSON body parser (http-errors)
    if (isClientHttpError(exception)) {
      return this.fromStatus(
        exception.statusCode,
        exception.message,
        exception,
      );
    }

    return this.internal(exception);
  }

  private fromStatus(
    status: number,
    message: string,
    exception: unknown,
  ): ApiErrorBody {
    if (status >= 500) return this.internal(exception, status);
    return {
      statusCode: status,
      code: CODES_BY_STATUS[status] ?? ErrorCode.BAD_REQUEST,
      message,
    };
  }

  private internal(
    exception: unknown,
    status: number = HttpStatus.INTERNAL_SERVER_ERROR,
  ): ApiErrorBody {
    this.logger.error(
      exception instanceof Error
        ? (exception.stack ?? exception.message)
        : exception,
    );
    return {
      statusCode: status,
      code: ErrorCode.INTERNAL_ERROR,
      message: INTERNAL_MESSAGE,
    };
  }
}

/** An http-errors error that is safe to show (`expose`), with a 4xx status. */
function isClientHttpError(
  exception: unknown,
): exception is { statusCode: number; message: string } {
  if (typeof exception !== 'object' || exception === null) return false;
  const { statusCode, message, expose } = exception as Record<string, unknown>;
  return (
    expose === true &&
    typeof statusCode === 'number' &&
    statusCode >= 400 &&
    statusCode < 500 &&
    typeof message === 'string'
  );
}

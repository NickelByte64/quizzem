import { ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import {
  ThrottlerGuard as NestThrottlerGuard,
  ThrottlerLimitDetail,
} from '@nestjs/throttler';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';

@Injectable()
export class ThrottlerGuard extends NestThrottlerGuard {
  protected override async throwThrottlingException(
    ctx: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    throw new QuizzemException(
      HttpStatus.TOO_MANY_REQUESTS,
      ErrorCode.TOO_MANY_REQUESTS,
      'Too many requests. Please try again later.',
    );
  }
}

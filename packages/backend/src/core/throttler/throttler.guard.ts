import { ExecutionContext, Injectable } from '@nestjs/common';
import {
  ThrottlerGuard as NestThrottlerGuard,
  ThrottlerLimitDetail,
} from '@nestjs/throttler';
import { QuizzemErrors } from '~/core/errors/quizzem-errors.js';

@Injectable()
export class ThrottlerGuard extends NestThrottlerGuard {
  protected override async throwThrottlingException(
    ctx: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    throw QuizzemErrors.tooManyRequests(
      'Too many requests. Please try again later.',
    );
  }
}

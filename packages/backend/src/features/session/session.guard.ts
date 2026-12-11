import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ClsService } from 'nestjs-cls';
import { ConfigUtils } from '~/core/config/config.utils.js';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';
import { IS_PUBLIC } from '~/features/auth/decorator/public.decorator.js';
import { AuthStore } from '~/features/auth/store/auth.store.js';
import { SessionConstants } from '~/features/session/session.constants.js';
import { SessionService } from '~/features/session/session.service.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionService: SessionService,
    private readonly clsService: ClsService<AuthStore>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const token: string | undefined = !ConfigUtils.isDevEnv()
      ? req.cookies?.[SessionConstants.cookieSessionName]
      : req.signedCookies?.[SessionConstants.cookieSessionName];
    const session = token ? await this.sessionService.findValid(token) : null;
    if (!session) {
      throw new QuizzemException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        'Not signed in.',
      );
    }

    this.clsService.set('host', session.host);
    this.clsService.set('sessionId', session.id);

    return true;
  }
}

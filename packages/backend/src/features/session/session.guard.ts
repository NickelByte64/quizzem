import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ClsService } from 'nestjs-cls';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';
import { IS_PUBLIC } from '~/features/auth/decorator/public.decorator.js';
import { AuthStore } from '~/features/auth/store/auth.store.js';
import { SessionCookieService } from '~/features/session/session-cookie.service.js';
import { SessionService } from '~/features/session/session.service.js';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionService: SessionService,
    private readonly sessionCookieService: SessionCookieService,
    private readonly clsService: ClsService<AuthStore>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const token = this.sessionCookieService.read(req);

    const session = token ? await this.sessionService.findValid(token) : null;
    if (!session) {
      throw new QuizzemException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        'Not signed in.',
      );
    }

    this.clsService.set('user', session.user);
    this.clsService.set('sessionId', session.id);

    return true;
  }
}

import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ClsService } from 'nestjs-cls';
import { QuizzemErrors } from '~/core/errors/quizzem-errors.js';
import { IS_PUBLIC } from '~/features/auth/decorator/public.decorator.js';
import { AuthStore } from '~/features/auth/store/auth.store.js';
import { SessionsCookiesService } from '~/features/sessions/sessions-cookies.service.js';
import { SessionsService } from '~/features/sessions/sessions.service.js';

@Injectable()
export class SessionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionsService: SessionsService,
    private readonly sessionsCookiesService: SessionsCookiesService,
    private readonly clsService: ClsService<AuthStore>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const token = this.sessionsCookiesService.read(req);

    const session = token ? await this.sessionsService.findValid(token) : null;
    if (!session) {
      throw QuizzemErrors.unauthorized('Not signed in.');
    }

    this.clsService.set('user', session.user);
    this.clsService.set('sessionId', session.id);

    return true;
  }
}

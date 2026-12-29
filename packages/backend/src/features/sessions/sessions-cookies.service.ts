import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type CookieOptions, type Request, type Response } from 'express';
import { Config } from '~/core/config/config.schema.js';
import { SessionsConstants } from '~/features/sessions/sessions.constants.js';

/** Writes, reads and clears the signed session cookie. */
@Injectable()
export class SessionsCookiesService {
  private readonly options: CookieOptions;

  constructor(configService: ConfigService<Config, true>) {
    this.options = {
      httpOnly: true,
      sameSite: 'lax',
      secure: configService.get('COOKIE_SECURE', { infer: true }),
      signed: true,
      path: '/',
    };
  }

  set(res: Response, token: string): void {
    res.cookie(SessionsConstants.cookieSessionName, token, {
      ...this.options,
      maxAge: SessionsConstants.sessionTTL,
    });
  }

  /** Returns the token only if the signature is valid. */
  read(req: Request): string | undefined {
    const token: unknown =
      req.signedCookies?.[SessionsConstants.cookieSessionName];
    return typeof token === 'string' ? token : undefined;
  }

  clear(res: Response): void {
    res.clearCookie(SessionsConstants.cookieSessionName, this.options);
  }
}

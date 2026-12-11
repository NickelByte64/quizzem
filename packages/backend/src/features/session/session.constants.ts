import { type CookieOptions } from 'express';
import { ConfigUtils } from '~/core/config/config.utils.js';

export class SessionConstants {
  // session expires after 30 days
  static readonly sessionTTL: number = 30 * 24 * 60 * 60 * 1000;
  static readonly cookieSessionName: string = 'sesh';
  static readonly cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: !ConfigUtils.isDevEnv(),
    path: '/',
    maxAge: this.sessionTTL,
  };
}

import { type Request } from 'express';
import { ConfigUtils } from '~/core/config/config.utils.js';
import { SessionConstants } from '~/features/session/session.constants.js';

export class SessionUtils {
  static readSessionToken(req: Request): string | undefined {
    return ConfigUtils.isDevEnv()
      ? req.cookies?.[SessionConstants.cookieSessionName]
      : req.signedCookies?.[SessionConstants.cookieSessionName];
  }
}

import { ThrottlerModuleOptions } from '@nestjs/throttler';
import { ConfigUtils } from '~/core/config/config.utils.js';

export class ThrottlerUtils {
  static initOptions(): ThrottlerModuleOptions {
    return {
      throttlers: [
        { limit: ConfigUtils.isDevEnv() ? 1000 : 120, ttl: 60 * 1000 },
      ],
    };
  }
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvConfig } from 'src/core/config/env-config/env-config.types';

@Injectable()
export class EnvConfigService extends ConfigService<EnvConfig> {
  constructor() {
    super();
  }

  isDevelopment(): boolean {
    return super.get('NODE_ENV') === 'development';
  }

  isProduction(): boolean {
    return super.get('NODE_ENV') === 'production';
  }
}

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { resolve } from 'node:path';
import { Config, NodeEnv } from '~/core/config/config.schema.js';

export class ConfigUtils {
  private static readonly REPOSITORY_ROOT = resolve(
    import.meta.dirname,
    '../../../../..',
  );

  static determineEnvFilePaths(): string[] {
    const env = process.env.NODE_ENV;
    return env ? [resolve(this.REPOSITORY_ROOT, `.env.${env}`)] : [];
  }

  static validate(env: Record<string, unknown>): Config {
    const config = plainToInstance(Config, env, {
      enableImplicitConversion: true,
    });
    const errors = validateSync(config);

    if (errors.length > 0) {
      const messages = errors.map((error) =>
        error.value === undefined
          ? `${error.property} is missing`
          : Object.values(error.constraints ?? {}).join(', '),
      );
      throw new Error(
        `Invalid environment configuration:\n- ${messages.join('\n- ')}`,
      );
    }

    return config;
  }

  static isDevEnv(): boolean {
    return process.env.NODE_ENV === NodeEnv.DEVELOPMENT;
  }

  static isStagingEnv(): boolean {
    return process.env.NODE_ENV === NodeEnv.STAGING;
  }

  static isProdEnv(): boolean {
    return process.env.NODE_ENV === NodeEnv.PRODUCTION;
  }
}

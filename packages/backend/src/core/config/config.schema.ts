import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum NodeEnv {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production',
}

/**
 * All environment variables used by the application.
 * They are validated and converted to these types at startup (see `ConfigUtils.validate`),
 * so a missing or invalid variable stops the app at boot instead of failing on the first request.
 */
export class Config {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv;

  // backend configuration
  @IsInt()
  @Min(1)
  @Max(65535)
  BACKEND_PORT: number = 3000;

  // Database configuration
  @IsString()
  @IsNotEmpty()
  DB_CLIENT: string;

  @IsString()
  @IsNotEmpty()
  DB_HOST: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT: number;

  @IsString()
  @IsNotEmpty()
  DB_USER: string;

  @IsString()
  @IsNotEmpty()
  DB_PASSWORD: string;

  @IsString()
  @IsNotEmpty()
  DB_NAME: string;

  @IsString()
  @IsNotEmpty()
  DB_SCHEMA: string = 'public';

  @IsString()
  @IsNotEmpty()
  COOKIE_SECRET: string;

  /**
   * Sets the `Secure` flag on the session cookie. Keep it `false` while the app is served over plain HTTP
   * (e.g. phones on the local network), otherwise browsers drop the cookie.
   */
  // parsed by hand: implicit conversion would turn the string "false" into `true`
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      obj.COOKIE_SECURE === true || obj.COOKIE_SECURE === 'true',
  )
  @IsBoolean()
  COOKIE_SECURE: boolean = false;
}

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { Config } from '~/core/config/config.schema.js';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // the frontend proxy runs on this machine and forwards the client IP (X-Forwarded-For),
  // so req.ip, and with it the rate limiting, is per device instead of one shared 127.0.0.1
  app.set('trust proxy', 'loopback');

  const configService = app.get(ConfigService<Config>);

  app.setGlobalPrefix('api');
  app.use(cookieParser(configService.getOrThrow('COOKIE_SECRET')));

  await app.listen(process.env.BACKEND_PORT ?? 3000);
}
await bootstrap();

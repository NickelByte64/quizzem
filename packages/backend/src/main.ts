import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { Config } from '~/core/config/config.schema.js';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService<Config>);

  app.setGlobalPrefix('api');
  app.use(cookieParser(configService.getOrThrow('COOKIE_SECRET')));

  await app.listen(process.env.BACKEND_PORT ?? 3000);
}
await bootstrap();

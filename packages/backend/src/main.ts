import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.enableCors({
    // TODO needs changing to env url
    origin: '*',
    credentials: true,
  });
  app.use(cookieParser());

  await app.listen(process.env.BACKEND_PORT ?? 3000);
}
await bootstrap();

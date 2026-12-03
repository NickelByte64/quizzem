import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { WsAdapter } from '@nestjs/platform-ws';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Shows with many questions are bigger than the 100 kB default.
  app.useBodyParser('json', { limit: '5mb' });
  app.useWebSocketAdapter(new WsAdapter(app));
  // Ctrl+C / SIGTERM run the shutdown hooks: the match is saved, the DB closed.
  app.enableShutdownHooks();
  // Not PORT: tools that start the whole dev setup set PORT for the frontend.
  await app.listen(process.env.BACKEND_PORT ?? 3000);
}
await bootstrap();

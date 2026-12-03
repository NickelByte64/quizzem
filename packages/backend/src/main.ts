import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useWebSocketAdapter(new WsAdapter(app));
  // Ctrl+C / SIGTERM run the shutdown hooks: the match is saved, the DB closed.
  app.enableShutdownHooks();
  // Not PORT: tools that start the whole dev setup set PORT for the frontend.
  await app.listen(process.env.BACKEND_PORT ?? 3000);
}
await bootstrap();

import { QuizzemApp } from '~/core/quizzem-app.js';

async function bootstrap(): Promise<void> {
  const app = new QuizzemApp();

  await app.startApp(3000);
}

bootstrap().catch(console.error);

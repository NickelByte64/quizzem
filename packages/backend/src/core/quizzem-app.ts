import express, { type Express } from 'express';
import { ShowModule } from '~/featues/show/show.module.js';

export class QuizzemApp {
  private readonly app: Express;

  constructor() {
    this.app = express();
    this.app.use(express.json());

    this.initRoutes();
  }

  private initRoutes() {
    this.app.use(ShowModule.basePath, ShowModule.init());
  }

  public getApp(): Express {
    return this.app;
  }

  public async startApp(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = this.app.listen(port);

      server.on('listening', () => {
        console.log(`Server listening on ${port}`);
        resolve();
      });

      server.on('error', reject);
    });
  }
}

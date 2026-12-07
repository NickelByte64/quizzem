import express, { type Express } from 'express';
import { ShowModule } from '~/featues/show/show.module.js';

export class QuizzemApp {
  private readonly app: Express;

  constructor() {
    this.app = express();

    this.configApp();
    this.initRoutes();
  }

  private configApp(): void {
    this.app.use(express.json());
  }

  private initRoutes() {
    const modules = [ShowModule];

    for (const Module of modules) {
      const newModule = new Module();

      const basePath = newModule.basePath.startsWith('/') ? newModule.basePath : '/' + newModule.basePath;

      this.app.use(basePath, newModule.init());
    }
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

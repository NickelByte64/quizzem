import { Router } from 'express';

export abstract class BaseController {
  protected readonly router: Router;

  constructor() {
    this.router = Router();
    this.initRoutes();
  }

  protected abstract initRoutes(): void;

  public getRouter(): Router {
    return this.router;
  }
}

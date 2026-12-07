import { Router, type Request, type Response } from 'express';

export class ShowController {
  private readonly router: Router;
  public readonly basePath: string = 'shows';

  constructor() {
    this.router = Router();
    this.initRoutes();
  }

  list(req: Request, res: Response) {
    console.log('shows:list');
  }

  getBy(req: Request, res: Response) {
    console.log('shows:getBy');
  }

  private initRoutes(): void {
    this.router.get('/', this.list.bind(this));
    this.router.get('/:id', this.getBy.bind(this));
  }

  public getRouter(): Router {
    return this.router;
  }
}

import { type NextFunction, type Request, type Response } from 'express';
import { BaseController } from '~/core/modules/base-controller.js';

export class ShowController extends BaseController {
  constructor() {
    super();
  }

  public list(req: Request, res: Response, next: NextFunction) {
    console.log('shows:list');
  }

  public getBy(req: Request, res: Response, next: NextFunction) {
    console.log('shows:getBy');
  }

  protected initRoutes(): void {
    this.router.get('/', this.list.bind(this));
    this.router.get('/:id', this.getBy.bind(this));
  }
}

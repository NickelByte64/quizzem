import type { Router } from 'express';
import { BaseModule } from '~/core/modules/base-module.js';
import { ShowController } from '~/featues/show/show.controller.js';

export class ShowModule extends BaseModule {
  public readonly basePath: string = '/shows';

  public init(): Router {
    // const repository = new ShowRepository();
    // const service = new ShowService(repository);
    const controller = new ShowController();
    return controller.getRouter();
  }
}

import { ShowController } from '~/featues/show/show.controller.js';

export class ShowModule {
  static readonly basePath: string = '/shows';

  static init() {
    // const repository = new ShowRepository();
    // const service = new ShowService(repository);
    const controller = new ShowController();

    return controller.getRouter();
  }
}

import type { Router } from 'express';

export abstract class BaseModule {
  public abstract readonly basePath: string;

  public abstract init(): Router;
}

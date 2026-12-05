import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { InfoController } from './app/info.controller.js';
import { DbModule } from './db/db.module.js';
import { AppErrorFilter } from './errors/app-error.filter.js';

/**
 * What every feature uses and that knows no feature: database, errors, auth (host PIN), HTTP helpers, runtime.
 * Features import from `core/`, never the other way round.
 */
@Module({
  imports: [DbModule],
  controllers: [InfoController],
  providers: [{ provide: APP_FILTER, useClass: AppErrorFilter }],
})
export class CoreModule {}

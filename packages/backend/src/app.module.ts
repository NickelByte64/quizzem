import { Module } from '@nestjs/common';
import { InfoController } from './app/info.controller.js';
import { DbModule } from './db/db.module.js';
import { HistoryController } from './history/history.controller.js';
import { LibraryModule } from './library/library.module.js';
import { ShowModule } from './show/show.module.js';

@Module({
  imports: [DbModule, ShowModule, LibraryModule],
  controllers: [HistoryController, InfoController],
})
export class AppModule {}

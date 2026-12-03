import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DbModule } from './db/db.module.js';
import { HistoryController } from './history/history.controller.js';
import { LibraryModule } from './library/library.module.js';
import { ShowModule } from './show/show.module.js';

@Module({
  imports: [DbModule, ShowModule, LibraryModule],
  controllers: [AppController, HistoryController],
  providers: [AppService],
})
export class AppModule {}

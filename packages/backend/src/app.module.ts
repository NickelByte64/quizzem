import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DbModule } from './db/db.module.js';
import { ShowModule } from './show/show.module.js';

@Module({
  imports: [DbModule, ShowModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

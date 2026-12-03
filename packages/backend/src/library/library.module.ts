import { Module } from '@nestjs/common';
import { ShowModule } from '../show/show.module.js';
import { ShowsController } from './shows.controller.js';

@Module({
  imports: [ShowModule],
  controllers: [ShowsController],
})
export class LibraryModule {}

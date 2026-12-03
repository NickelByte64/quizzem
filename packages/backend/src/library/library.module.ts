import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { ShowModule } from '../show/show.module.js';
import { ShowArchiveService } from './show-archive.js';
import { ShowsController } from './shows.controller.js';

@Module({
  imports: [ShowModule, MediaModule],
  controllers: [ShowsController],
  providers: [ShowArchiveService],
})
export class LibraryModule {}

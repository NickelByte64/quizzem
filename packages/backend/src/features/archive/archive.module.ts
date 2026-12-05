import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.js';
import { MediaModule } from '../media/media.module.js';
import { ShowsModule } from '../shows/shows.module.js';
import { ArchiveController } from './archive.controller.js';
import { ShowArchiveService } from './show-archive.js';

/** Show export/import as `.zip` (show + media). Built on the shows and media features. */
@Module({
  imports: [ShowsModule, MediaModule, CategoriesModule],
  controllers: [ArchiveController],
  providers: [ShowArchiveService],
})
export class ArchiveModule {}

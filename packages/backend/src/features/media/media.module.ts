import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { MediaRepository, SqliteMediaRepository } from './media.repository.js';
import { DiskMediaStore, MediaStore } from '../../core/media/media-store.js';
import { MediaService } from './media.service.js';

@Module({
  providers: [{ provide: MediaStore, useClass: DiskMediaStore }, { provide: MediaRepository, useClass: SqliteMediaRepository }, MediaService],
  controllers: [MediaController],
  exports: [MediaService],
})
export class MediaModule {}

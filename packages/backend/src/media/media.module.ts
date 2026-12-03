import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { DiskMediaStore, MediaStore } from './media-store.js';
import { MediaService } from './media.service.js';

@Module({
  providers: [{ provide: MediaStore, useClass: DiskMediaStore }, MediaService],
  controllers: [MediaController],
  exports: [MediaService],
})
export class MediaModule {}

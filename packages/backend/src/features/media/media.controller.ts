import { Controller, Get, NotFoundException, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { MediaRef } from '@quizzem/shared';
import type { Request, Response } from 'express';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { MediaService, toRef } from './media.service.js';

@Controller()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  /** Raw body upload: `Content-Type` is the file's type, `?name=` its file name. For the question bank (no show). */
  @Post('api/media')
  @UseGuards(HostPinGuard)
  async uploadLoose(@Query('name') name: string | undefined, @Req() req: Request): Promise<MediaRef> {
    return toRef(await this.media.upload(req, req.header('content-type') ?? '', name || undefined));
  }

  /** Same, for a show being edited. */
  @Post('api/shows/:id/media')
  @UseGuards(HostPinGuard)
  async upload(@Param('id') showId: string, @Query('name') name: string | undefined, @Req() req: Request): Promise<MediaRef> {
    return toRef(await this.media.upload(req, req.header('content-type') ?? '', name || undefined, showId));
  }

  /** Pictures uploaded before they were shrunk in the browser: the editor shrinks them one by one. */
  @Get('api/media/large-images')
  @UseGuards(HostPinGuard)
  async largeImages(): Promise<{ id: string; mime: string; size: number; name?: string }[]> {
    return (await this.media.largeImages()).map(({ id, mime, size, name }) => ({ id, mime, size, ...(name ? { name } : {}) }));
  }

  /** Raw body: a smaller copy of picture `id` (same id afterwards). */
  @Put('api/media/:id')
  @UseGuards(HostPinGuard)
  async replace(@Param('id') id: string, @Query('name') name: string | undefined, @Req() req: Request): Promise<MediaRef> {
    return toRef(await this.media.replaceImage(id, req, req.header('content-type') ?? '', name || undefined));
  }

  /** Public: screen and phones load media. Ids are random UUIDs. Supports range requests (video seeking). */
  @Get('media/:id')
  async serve(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const media = await this.media.get(id);
    if (!media) throw new NotFoundException();
    res.sendFile(this.media.store.localPath(media.file), {
      // An uploaded SVG/HTML-ish file must not run scripts on our origin.
      headers: {
        'Content-Type': media.mime,
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
      },
      // The dev data dir is `.data`: without this, express refuses the dot-folder path with a 404.
      dotfiles: 'allow',
      // Content never changes under the same id (except for a smaller copy of the same picture, see replaceImage).
      maxAge: '1y',
      immutable: true,
    });
  }
}

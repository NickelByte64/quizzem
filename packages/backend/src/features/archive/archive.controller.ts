import { Controller, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { ShowDoc } from '@quizzem/shared';
import type { Request, Response } from 'express';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { readBody } from '../../core/http/read-body.js';
import { MAX_ARCHIVE_BYTES, ShowArchiveService } from './show-archive.js';

@Controller('api/shows')
@UseGuards(HostPinGuard)
export class ArchiveController {
  constructor(private readonly archive: ShowArchiveService) {}

  /** Raw `.zip` body; always creates a new show. */
  @Post('import')
  async import(@Req() req: Request): Promise<ShowDoc> {
    return this.archive.import(await readBody(req, MAX_ARCHIVE_BYTES));
  }

  @Get(':id/export')
  async export(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const { filename, data } = await this.archive.export(id);
    res
      .attachment(filename)
      .type('application/zip')
      .send(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  }
}

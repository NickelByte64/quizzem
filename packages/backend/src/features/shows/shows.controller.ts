import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, UseGuards } from '@nestjs/common';
import type { ShowDoc, ShowListItem } from '@quizzem/shared';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { ShowsService } from './shows.service.js';

/** Show library for the editor. Edits apply to the next match: a running match keeps its own copy. */
@Controller('api/shows')
@UseGuards(HostPinGuard)
export class ShowsController {
  constructor(private readonly shows: ShowsService) {}

  @Get()
  list(): Promise<ShowListItem[]> {
    return this.shows.list();
  }

  @Post()
  create(): Promise<ShowDoc> {
    return this.shows.create();
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<ShowDoc> {
    return found(await this.shows.get(id));
  }

  /** Checked by the shared show schema, then each game by its game type (in ShowsService). */
  @Put(':id')
  async update(@Param('id') id: string, @Body() body: unknown): Promise<ShowDoc> {
    return found(await this.shows.update(id, body));
  }

  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string): Promise<ShowDoc> {
    return found(await this.shows.duplicate(id));
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    if (!(await this.shows.delete(id))) throw new NotFoundException('Show not found.');
  }
}

function found<T>(value: T | undefined): T {
  if (!value) throw new NotFoundException('Show not found.');
  return value;
}

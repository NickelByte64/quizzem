import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { ShowDoc, ShowListItem } from '@quizzem/shared';
import { type ShowDefinition, ShowRepository } from '../db/repositories.js';
import { MatchService } from '../show/match.service.js';
import { HostPinGuard } from './host-pin.guard.js';
import { ShowErrorFilter } from './show-error.filter.js';
import { blankShow, normalizeShow } from './show-input.js';

/** Show library for the editor. Edits apply to the next match: a running match keeps its own copy. */
@Controller('api/shows')
@UseGuards(HostPinGuard)
@UseFilters(ShowErrorFilter)
export class ShowsController {
  constructor(
    private readonly shows: ShowRepository,
    private readonly match: MatchService,
  ) {}

  @Get()
  async list(): Promise<ShowListItem[]> {
    const shows = await this.shows.list();
    return shows.map((s) => ({ ...s, inUse: s.id === this.match.currentShowId }));
  }

  @Post()
  async create(): Promise<ShowDoc> {
    return toDoc(await this.shows.create(blankShow()));
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<ShowDoc> {
    return toDoc(await this.find(id));
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() body: unknown): Promise<ShowDoc> {
    const show = await this.shows.update(id, normalizeShow(body));
    if (!show) throw new NotFoundException('Show not found.');
    return toDoc(show);
  }

  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string): Promise<ShowDoc> {
    const show = await this.find(id);
    return toDoc(await this.shows.create({ ...show, title: `${show.title} (copy)`.slice(0, 100) }));
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    if (id === this.match.currentShowId) throw new ConflictException('The running match uses this show.');
    if (!(await this.shows.delete(id))) throw new NotFoundException('Show not found.');
  }

  private async find(id: string): Promise<ShowDefinition> {
    const show = await this.shows.get(id);
    if (!show) throw new NotFoundException('Show not found.');
    return show;
  }
}

function toDoc(show: ShowDefinition): ShowDoc {
  return { ...show, updatedAt: show.updatedAt ?? 0 } as ShowDoc;
}

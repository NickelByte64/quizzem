import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { HostsGuard } from '~/features/hosts/hosts.guard.js';
import { CreateShowInputDto } from '~/features/shows/dto/create-show-input.dto.js';
import { ShowListItemDto } from '~/features/shows/dto/show-list-item.dto.js';
import { ShowsService } from '~/features/shows/shows.service.js';

@Controller('shows')
@UseGuards(HostsGuard)
export class ShowsController {
  constructor(private readonly showsService: ShowsService) {}

  @Get()
  async list(): Promise<ShowListItemDto[]> {
    return await this.showsService.list();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateShowInputDto): Promise<void> {
    return await this.showsService.create(dto);
  }
}

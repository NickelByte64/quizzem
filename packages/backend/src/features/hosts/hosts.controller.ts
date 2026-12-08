import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CreateHostDto } from '~/features/hosts/dto/create-host.dto.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Controller('hosts')
export class HostsController {
  constructor(private readonly hostsService: HostsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async create(@Body() dto: CreateHostDto): Promise<void> {
    return await this.hostsService.create(dto);
  }
}

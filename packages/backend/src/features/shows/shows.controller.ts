import { Controller, Get, UseGuards } from '@nestjs/common';
import { HostsGuard } from '~/features/hosts/hosts.guard.js';
import { ShowsService } from '~/features/shows/shows.service.js';

@Controller('shows')
@UseGuards(HostsGuard)
export class ShowsController {
  constructor(private readonly showsService: ShowsService) {}

  @Get()
  test() {
    console.log('guard works');
  }
}

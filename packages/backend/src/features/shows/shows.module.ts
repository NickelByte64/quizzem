import { Module } from '@nestjs/common';
import { HostsModule } from '~/features/hosts/hosts.module.js';
import { ShowsController } from '~/features/shows/shows.controller.js';
import { ShowsRepository } from '~/features/shows/shows.repository.js';
import { ShowsService } from '~/features/shows/shows.service.js';

@Module({
  imports: [HostsModule],
  controllers: [ShowsController],
  providers: [ShowsRepository, ShowsService],
})
export class ShowsModule {}

import { Module } from '@nestjs/common';
import { HostsModule } from '~/features/hosts/hosts.module.js';
import { ShowsModule } from '~/features/shows/shows.module.js';

@Module({
  imports: [HostsModule, ShowsModule],
})
export class FeaturesModule {}

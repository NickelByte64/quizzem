import { Module } from '@nestjs/common';
import { AuthContextModule } from '~/features/auth-context/auth-context.module.js';
import { AuthModule } from '~/features/auth/auth.module.js';
import { HostsModule } from '~/features/hosts/hosts.module.js';
import { ShowsModule } from '~/features/shows/shows.module.js';

@Module({
  imports: [AuthModule, AuthContextModule, HostsModule, ShowsModule],
})
export class FeaturesModule {}

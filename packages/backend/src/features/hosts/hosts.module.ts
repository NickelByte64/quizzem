import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { HostsController } from '~/features/hosts/hosts.controller.js';
import { HostsGuard } from '~/features/hosts/hosts.guard.js';
import { HostsRepository } from '~/features/hosts/hosts.repository.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Module({
  imports: [CryptoModule],
  controllers: [HostsController],
  providers: [HostsRepository, HostsService, HostsGuard],
  exports: [HostsGuard, HostsService],
})
export class HostsModule {}

import { Module } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { HostsController } from '~/features/hosts/hosts.controller.js';
import { HostsGuard } from '~/features/hosts/hosts.guard.js';
import { HostsRepository } from '~/features/hosts/hosts.repository.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Module({
  controllers: [HostsController],
  providers: [CryptoService, HostsRepository, HostsService, HostsGuard],
  exports: [HostsGuard, HostsService],
})
export class HostsModule {}

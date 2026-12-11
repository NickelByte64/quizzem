import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { HostsController } from '~/features/hosts/hosts.controller.js';
import { HostsRepository } from '~/features/hosts/hosts.repository.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Module({
  imports: [CryptoModule],
  controllers: [HostsController],
  providers: [HostsRepository, HostsService],
  exports: [HostsService],
})
export class HostsModule {}

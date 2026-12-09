import { Module } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { AuthController } from '~/features/auth/auth.controller.js';
import { AuthService } from '~/features/auth/auth.service.js';
import { HostsRepository } from '~/features/hosts/hosts.repository.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Module({
  controllers: [AuthController],
  providers: [CryptoService, HostsRepository, HostsService, AuthService],
})
export class AuthModule {}

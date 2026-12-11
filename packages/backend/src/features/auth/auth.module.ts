import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { AuthController } from '~/features/auth/auth.controller.js';
import { AuthService } from '~/features/auth/auth.service.js';
import { HostsModule } from '~/features/hosts/hosts.module.js';
import { SessionGuard } from '~/features/session/session.guard.js';
import { SessionModule } from '~/features/session/session.module.js';

@Module({
  imports: [CryptoModule, SessionModule, HostsModule],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: SessionGuard }],
})
export class AuthModule {}

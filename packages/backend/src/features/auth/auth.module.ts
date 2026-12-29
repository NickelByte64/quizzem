import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { AuthController } from '~/features/auth/auth.controller.js';
import { AuthService } from '~/features/auth/auth.service.js';
import { SessionsGuard } from '~/features/sessions/sessions.guard.js';
import { SessionsModule } from '~/features/sessions/sessions.module.js';
import { UsersModule } from '~/features/users/users.module.js';

@Module({
  imports: [CryptoModule, SessionsModule, UsersModule],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: SessionsGuard }],
})
export class AuthModule {}

import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { SessionCleanUp } from '~/features/session/session.cleanup.js';
import { SessionRepository } from '~/features/session/session.repository.js';
import { SessionService } from '~/features/session/session.service.js';

@Module({
  imports: [CryptoModule],
  providers: [SessionRepository, SessionService, SessionCleanUp],
  exports: [SessionService],
})
export class SessionModule {}

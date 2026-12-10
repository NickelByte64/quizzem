import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { SessionRepository } from '~/features/session/session.repository.js';
import { SessionService } from '~/features/session/session.service.js';

@Module({
  imports: [CryptoModule],
  providers: [SessionRepository, SessionService],
  exports: [SessionService],
})
export class SessionModule {}

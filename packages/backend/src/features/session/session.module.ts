import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { SessionCookieService } from '~/features/session/session-cookie.service.js';
import { SessionCleanUp } from '~/features/session/session.cleanup.js';
import { SessionRepository } from '~/features/session/session.repository.js';
import { SessionService } from '~/features/session/session.service.js';

@Module({
  imports: [CryptoModule],
  providers: [
    SessionRepository,
    SessionService,
    SessionCookieService,
    SessionCleanUp,
  ],
  exports: [SessionService, SessionCookieService],
})
export class SessionModule {}

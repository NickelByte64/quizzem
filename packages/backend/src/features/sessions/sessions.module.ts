import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { SessionsCookiesService } from '~/features/sessions/sessions-cookies.service.js';
import { SessionsCleanUp } from '~/features/sessions/sessions.cleanup.js';
import { SessionsRepository } from '~/features/sessions/sessions.repository.js';
import { SessionsService } from '~/features/sessions/sessions.service.js';

@Module({
  imports: [CryptoModule],
  providers: [
    SessionsRepository,
    SessionsService,
    SessionsCookiesService,
    SessionsCleanUp,
  ],
  exports: [SessionsService, SessionsCookiesService],
})
export class SessionsModule {}

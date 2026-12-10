import { Injectable } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { CreateSessionDto } from '~/features/session/dto/create-session.dto.js';
import { SessionConstants } from '~/features/session/session.constants.js';
import { SessionRepository } from '~/features/session/session.repository.js';

@Injectable()
export class SessionService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(dto: CreateSessionDto): Promise<string> {
    const expiresAt = new Date(Date.now() + SessionConstants.sessionTTL);
    const token = this.cryptoService.generateRandomString();
    const tokenHash = this.cryptoService.generateRandomHash(token);

    await this.sessionRepository.create({
      host_id: dto.hostId,
      expires_at: expiresAt,
      token_hash: tokenHash,
    });

    return token;
  }

  async find(): Promise<void> {}

  async delete(): Promise<void> {}
}

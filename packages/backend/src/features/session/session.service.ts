import { Injectable } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { CreateSessionDto } from '~/features/session/dto/create-session.dto.js';
import { SessionDto } from '~/features/session/dto/session.dto.js';
import { SessionConstants } from '~/features/session/session.constants.js';
import { SessionMapper } from '~/features/session/session.mapper.js';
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
    const tokenHash = this.cryptoService.sha256(token);

    await this.sessionRepository.create({
      host_id: dto.hostId,
      expires_at: expiresAt,
      token_hash: tokenHash,
    });

    return token;
  }

  async findValid(token: string): Promise<SessionDto | null> {
    const tokenHash = this.cryptoService.sha256(token);
    const row = await this.sessionRepository.findValidByTokenHash(tokenHash);
    return row ? SessionMapper.sessionHostModelToSessionDto(row) : null;
  }

  async revokeByToken(token: string): Promise<void> {
    const tokenHash = this.cryptoService.sha256(token);
    await this.sessionRepository.deleteByTokenHash(tokenHash);
  }

  async deleteExpired(): Promise<void> {
    await this.sessionRepository.deleteExpired();
  }
}

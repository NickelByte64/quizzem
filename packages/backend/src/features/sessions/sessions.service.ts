import { Injectable } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { CreateSessionDto } from '~/features/sessions/dto/create-session.dto.js';
import { SessionDto } from '~/features/sessions/dto/session.dto.js';
import { SessionsConstants } from '~/features/sessions/sessions.constants.js';
import { SessionsMapper } from '~/features/sessions/sessions.mapper.js';
import { SessionsRepository } from '~/features/sessions/sessions.repository.js';

@Injectable()
export class SessionsService {
  constructor(
    private readonly sessionsRepository: SessionsRepository,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(dto: CreateSessionDto): Promise<string> {
    const expiresAt = new Date(Date.now() + SessionsConstants.sessionTTL);
    const token = this.cryptoService.generateRandomString();
    const tokenHash = this.cryptoService.sha256(token);

    await this.sessionsRepository.create({
      user_id: dto.userId,
      expires_at: expiresAt,
      token_hash: tokenHash,
    });

    return token;
  }

  async findValid(token: string): Promise<SessionDto | null> {
    const tokenHash = this.cryptoService.sha256(token);
    const row = await this.sessionsRepository.findValidByTokenHash(tokenHash);
    return row ? SessionsMapper.sessionUserModelToSessionDto(row) : null;
  }

  async revokeByToken(token: string): Promise<void> {
    const tokenHash = this.cryptoService.sha256(token);
    await this.sessionsRepository.deleteByTokenHash(tokenHash);
  }

  async deleteExpired(): Promise<void> {
    await this.sessionsRepository.deleteExpired();
  }
}

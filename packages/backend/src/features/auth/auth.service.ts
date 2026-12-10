import { Transactional } from '@nestjs-cls/transactional';
import { HttpStatus, Injectable } from '@nestjs/common';
import { type CookieOptions } from 'express';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { HostsService } from '~/features/hosts/hosts.service.js';
import { SessionService } from '~/features/session/session.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly hostsService: HostsService,
    private readonly cryptoService: CryptoService,
    private readonly sessionService: SessionService,
  ) {}

  private readonly cookieSessionName = 'sesh';
  private readonly cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  };

  async signIn(dto: SignInDto): Promise<void> {
    const host = await this.hostsService.findByName(dto.name);
    if (!host) {
      throw new QuizzemException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        'Host does not exist.',
      );
    }

    const matches = await this.cryptoService.compare(
      dto.password,
      host.password,
    );
    if (!matches) {
      throw new QuizzemException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        'Could not sign in.',
      );
    }
  }

  async signUp(dto: SignUpDto): Promise<string> {
    if (await this.hostsService.findByName(dto.name)) {
      throw new QuizzemException(
        HttpStatus.CONFLICT,
        ErrorCode.ROW_ALREADY_EXISTS,
        'Host already exists.',
      );
    }

    const hashedPassword = await this.cryptoService.encrypt(dto.password);

    return await this.createHostWithSession(dto.name, hashedPassword);
  }

  @Transactional()
  private async createHostWithSession(
    name: string,
    password: string,
  ): Promise<string> {
    const host = await this.hostsService.create({ name, password });
    return await this.sessionService.create({ hostId: host.id });
  }
}

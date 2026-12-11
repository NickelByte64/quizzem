import { Transactional } from '@nestjs-cls/transactional';
import { HttpStatus, Injectable } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';
import { AuthContextService } from '~/features/auth-context/auth-context.service.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { HostDto } from '~/features/hosts/dto/host.dto.js';
import { HostsService } from '~/features/hosts/hosts.service.js';
import { SessionService } from '~/features/session/session.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly hostsService: HostsService,
    private readonly cryptoService: CryptoService,
    private readonly sessionService: SessionService,
    private readonly authContextService: AuthContextService,
  ) {}

  me(): HostDto {
    return this.authContextService.host;
  }

  async signIn(dto: SignInDto, prevToken: string | undefined): Promise<string> {
    const host = await this.hostsService.verifyCredentials(
      dto.name,
      dto.password,
    );
    if (!host) {
      throw new QuizzemException(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        'Invalid name or password.',
      );
    }
    if (prevToken) await this.revokeByToken(prevToken);

    return await this.sessionService.create({ hostId: host.id });
  }

  async signUp(dto: SignUpDto, prevToken: string | undefined): Promise<string> {
    if (await this.hostsService.findByName(dto.name)) {
      throw new QuizzemException(
        HttpStatus.CONFLICT,
        ErrorCode.ROW_ALREADY_EXISTS,
        'Name is already taken.',
        'name',
      );
    }

    if (prevToken) await this.revokeByToken(prevToken);

    const hashedPassword = await this.cryptoService.encrypt(dto.password);

    return await this.createHostWithSession(dto.name, hashedPassword);
  }

  @Transactional()
  private async createHostWithSession(
    name: string,
    password: string,
  ): Promise<string> {
    const host = await this.hostsService.create({ name, password });

    if (!host) {
      throw new QuizzemException(
        HttpStatus.CONFLICT,
        ErrorCode.ROW_ALREADY_EXISTS,
        'Name is already taken.',
        'name',
      );
    }

    return await this.sessionService.create({ hostId: host.id });
  }

  async revokeByToken(token: string): Promise<void> {
    await this.sessionService.revokeByToken(token);
  }
}

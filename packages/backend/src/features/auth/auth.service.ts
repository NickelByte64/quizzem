import { HttpStatus, Injectable } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { ErrorCode } from '~/core/errors/error-codes.js';
import { QuizzemException } from '~/core/errors/quizzem.exception.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly hostsService: HostsService,
    private readonly cryptoService: CryptoService,
  ) {}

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

  async signUp(dto: SignUpDto): Promise<void> {
    const hostExists = await this.hostsService.findByName(dto.name);
    if (hostExists) {
      throw new QuizzemException(
        HttpStatus.CONFLICT,
        ErrorCode.ROW_ALREADY_EXISTS,
        'Host already exists.',
      );
    }

    const hashedPassword = await this.cryptoService.encrypt(dto.password);

    return await this.hostsService.create({
      name: dto.name,
      password: hashedPassword,
    });
  }
}

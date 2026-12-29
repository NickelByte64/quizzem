import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { QuizzemErrors } from '~/core/errors/quizzem-errors.js';
import { AuthContextService } from '~/features/auth-context/auth-context.service.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { SessionsService } from '~/features/sessions/sessions.service.js';
import { UserDto } from '~/features/users/dto/user.dto.js';
import { UsersService } from '~/features/users/users.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly cryptoService: CryptoService,
    private readonly sessionsService: SessionsService,
    private readonly authContextService: AuthContextService,
  ) {}

  me(): UserDto {
    return this.authContextService.user;
  }

  async signIn(dto: SignInDto, prevToken: string | undefined): Promise<string> {
    const user = await this.usersService.verifyCredentials(
      dto.name,
      dto.password,
    );
    if (!user) {
      throw QuizzemErrors.unauthorized('Invalid name or password.');
    }
    if (prevToken) await this.revokeByToken(prevToken);

    return await this.sessionsService.create({ userId: user.id });
  }

  async signUp(dto: SignUpDto, prevToken: string | undefined): Promise<string> {
    if (await this.usersService.findByName(dto.name)) {
      throw QuizzemErrors.alreadyExists('Name is already taken.', 'name');
    }

    if (prevToken) await this.revokeByToken(prevToken);

    const hashedPassword = await this.cryptoService.encrypt(dto.password);

    return await this.createUserWithSession(dto.name, hashedPassword);
  }

  @Transactional()
  private async createUserWithSession(
    name: string,
    password: string,
  ): Promise<string> {
    const user = await this.usersService.create({ name, password });

    if (!user) {
      throw QuizzemErrors.alreadyExists('Name is already taken.', 'name');
    }

    return await this.sessionsService.create({ userId: user.id });
  }

  async revokeByToken(token: string): Promise<void> {
    await this.sessionsService.revokeByToken(token);
  }
}

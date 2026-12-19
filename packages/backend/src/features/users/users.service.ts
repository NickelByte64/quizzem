import { Injectable } from '@nestjs/common';
import { type UUID } from 'node:crypto';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { CreateUserDto } from '~/features/users/dto/create-user.dto.js';
import { UserDto } from '~/features/users/dto/user.dto.js';
import { type UserModel } from '~/features/users/model/user.model.js';
import { UsersMapper } from '~/features/users/users.mapper.js';
import { UsersRepository } from '~/features/users/users.repository.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(dto: CreateUserDto): Promise<UserDto | null> {
    const user = await this.usersRepository.create(dto);
    return user ? UsersMapper.toDto(user) : null;
  }

  async findByName(name: string): Promise<UserDto | null> {
    const user = await this.usersRepository.findByName(name);
    if (!user) return null;
    return UsersMapper.toDto(user);
  }

  /** The raw model, for other features that map it themselves. */
  async findById(id: UUID): Promise<UserModel | null> {
    return await this.usersRepository.findById(id);
  }

  async verifyCredentials(
    name: string,
    password: string,
  ): Promise<UserDto | null> {
    const user = await this.usersRepository.findByName(name);
    if (!user) return null;

    const matches = await this.cryptoService.compare(password, user.password);
    return matches ? UsersMapper.toDto(user) : null;
  }
}

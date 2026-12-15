import { Module } from '@nestjs/common';
import { CryptoModule } from '~/core/crypto/crypto.module.js';
import { UsersController } from '~/features/users/users.controller.js';
import { UsersRepository } from '~/features/users/users.repository.js';
import { UsersService } from '~/features/users/users.service.js';

@Module({
  imports: [CryptoModule],
  controllers: [UsersController],
  providers: [UsersRepository, UsersService],
  exports: [UsersService],
})
export class UsersModule {}

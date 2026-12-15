import { Module } from '@nestjs/common';
import { ShowsController } from '~/features/shows/shows.controller.js';
import { ShowsRepository } from '~/features/shows/shows.repository.js';
import { ShowsService } from '~/features/shows/shows.service.js';
import { UsersModule } from '~/features/users/users.module.js';

@Module({
  imports: [UsersModule],
  controllers: [ShowsController],
  providers: [ShowsRepository, ShowsService],
})
export class ShowsModule {}

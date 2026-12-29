import { Module } from '@nestjs/common';
import { QuestionsController } from '~/features/questions/questions.controller.js';
import { QuestionsRepository } from '~/features/questions/questions.repository.js';
import { QuestionsService } from '~/features/questions/questions.service.js';
import { UsersModule } from '~/features/users/users.module.js';

@Module({
  imports: [UsersModule],
  controllers: [QuestionsController],
  providers: [QuestionsRepository, QuestionsService],
})
export class QuestionsModule {}

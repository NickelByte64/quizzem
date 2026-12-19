import { Module } from '@nestjs/common';
import { QuestionsController } from '~/features/questions/question.controller.js';
import { QuestionsRepository } from '~/features/questions/question.repository.js';
import { QuestionsService } from '~/features/questions/question.service.js';
import { UsersModule } from '~/features/users/users.module.js';

@Module({
  imports: [UsersModule],
  controllers: [QuestionsController],
  providers: [QuestionsRepository, QuestionsService],
})
export class QuestionsModule {}

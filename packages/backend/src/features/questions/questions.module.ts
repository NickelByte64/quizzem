import { Module } from '@nestjs/common';
import { QuestionsController } from '~/features/questions/question.controller.js';
import { QuestionsRepository } from '~/features/questions/question.repository.js';
import { QuestionsService } from '~/features/questions/question.service.js';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsRepository, QuestionsService],
})
export class QuestionsModule {}

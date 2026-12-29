import { Module } from '@nestjs/common';
import { QuestionsController } from '~/features/questions/questions.controller.js';
import { QuestionsRepository } from '~/features/questions/questions.repository.js';
import { QuestionsService } from '~/features/questions/questions.service.js';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsRepository, QuestionsService],
})
export class QuestionsModule {}

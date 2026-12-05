import { Module } from '@nestjs/common';
import { QuestionsController } from './questions.controller.js';
import { QuestionRepository, SqliteQuestionRepository } from './questions.repository.js';
import { QuestionsService } from './questions.service.js';

/** Question bank. Other features use QuestionsService only. */
@Module({
  controllers: [QuestionsController],
  providers: [{ provide: QuestionRepository, useClass: SqliteQuestionRepository }, QuestionsService],
  exports: [QuestionsService],
})
export class QuestionsModule {}

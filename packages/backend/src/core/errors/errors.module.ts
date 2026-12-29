import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { QuizzemExceptionFilter } from '~/core/errors/quizzem-exception.filter.js';

@Module({
  providers: [{ provide: APP_FILTER, useClass: QuizzemExceptionFilter }],
})
export class ErrorsModule {}

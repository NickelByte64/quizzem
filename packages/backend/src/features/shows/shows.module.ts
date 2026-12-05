import { Module } from '@nestjs/common';
import { QuestionsModule } from '../questions/questions.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { ShowRepository, SqliteShowRepository } from './shows.repository.js';
import { ShowsController } from './shows.controller.js';
import { ShowsService } from './shows.service.js';

/** Show library. Uses the question bank and task library; other features use ShowsService only. */
@Module({
  imports: [QuestionsModule, TasksModule],
  controllers: [ShowsController],
  providers: [{ provide: ShowRepository, useClass: SqliteShowRepository }, ShowsService],
  exports: [ShowsService],
})
export class ShowsModule {}

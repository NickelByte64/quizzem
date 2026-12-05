import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.js';
import { QuestionsModule } from '../questions/questions.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { ShowRepository, KnexShowRepository } from './shows.repository.js';
import { ShowsController } from './shows.controller.js';
import { ShowsService } from './shows.service.js';

/** Show library. Uses the question bank, task library and categories; other features use ShowsService only. */
@Module({
  imports: [QuestionsModule, TasksModule, CategoriesModule],
  controllers: [ShowsController],
  providers: [{ provide: ShowRepository, useClass: KnexShowRepository }, ShowsService],
  exports: [ShowsService],
})
export class ShowsModule {}

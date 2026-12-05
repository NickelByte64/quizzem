import { Module } from '@nestjs/common';
import { TasksController } from './tasks.controller.js';
import { SqliteTaskRepository, TaskRepository } from './tasks.repository.js';
import { TasksService } from './tasks.service.js';

/** Physical task library. Other features use TasksService only. */
@Module({
  controllers: [TasksController],
  providers: [{ provide: TaskRepository, useClass: SqliteTaskRepository }, TasksService],
  exports: [TasksService],
})
export class TasksModule {}

import { Module } from '@nestjs/common';
import { TasksController } from './tasks.controller.js';
import { KnexTaskRepository, TaskRepository } from './tasks.repository.js';
import { TasksService } from './tasks.service.js';

/** Physical task library. Other features use TasksService only. */
@Module({
  controllers: [TasksController],
  providers: [{ provide: TaskRepository, useClass: KnexTaskRepository }, TasksService],
  exports: [TasksService],
})
export class TasksModule {}

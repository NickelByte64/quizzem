import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { type TaskDoc, type TaskInput, type TaskListItem, taskInputSchema } from '@quizzem/shared';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { ZodPipe } from '../../core/http/zod.pipe.js';
import { TasksService } from './tasks.service.js';

/** Physical task library CRUD. Deleting hides a task from the library; shows that use it keep it. */
@Controller('api/tasks')
@UseGuards(HostPinGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@Query('q') q?: unknown): Promise<TaskListItem[]> {
    return this.tasks.list(typeof q === 'string' ? q : undefined);
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<TaskDoc> {
    return found(await this.tasks.get(id));
  }

  @Post()
  create(@Body(new ZodPipe(taskInputSchema)) input: TaskInput): Promise<TaskDoc> {
    return this.tasks.create(input);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body(new ZodPipe(taskInputSchema)) input: TaskInput): Promise<TaskDoc> {
    return found(await this.tasks.update(id, input));
  }

  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string): Promise<TaskDoc> {
    return found(await this.tasks.duplicate(id));
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    if (!(await this.tasks.delete(id))) throw new NotFoundException('Task not found.');
  }
}

function found<T>(value: T | undefined): T {
  if (!value) throw new NotFoundException('Task not found.');
  return value;
}

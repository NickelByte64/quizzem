import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { type Task, type TaskDoc, type TaskInput, type TaskListItem, taskSchema } from '@quizzem/shared';
import { TaskRepository } from './tasks.repository.js';

/** The library of physical tasks. Physical games reference a task by id (see ShowsService). */
@Injectable()
export class TasksService {
  constructor(private readonly tasks: TaskRepository) {}

  list(q?: string): Promise<TaskListItem[]> {
    return this.tasks.list(q);
  }

  /** undefined if missing or deleted. */
  async get(id: string): Promise<TaskDoc | undefined> {
    const found = await this.tasks.get(id);
    if (!found || found.deleted) return undefined;
    const { deleted: _deleted, ...doc } = found;
    return doc;
  }

  async create(input: TaskInput): Promise<TaskDoc> {
    const id = randomUUID();
    await this.tasks.save(id, input);
    return (await this.get(id))!;
  }

  /** undefined if missing. */
  async update(id: string, input: TaskInput): Promise<TaskDoc | undefined> {
    if (!(await this.get(id))) return undefined;
    await this.tasks.save(id, input);
    return this.get(id);
  }

  async duplicate(id: string): Promise<TaskDoc | undefined> {
    const current = await this.get(id);
    if (!current) return undefined;
    const { id: _id, updatedAt: _u, ...input } = current;
    return this.create({ ...input, title: `${input.title} (copy)`.slice(0, 100) });
  }

  delete(id: string): Promise<boolean> {
    return this.tasks.delete(id);
  }

  // ---- for games (ShowsService) ----

  /** A game's task, also if deleted from the library. */
  async resolve(id: string): Promise<Task | undefined> {
    const found = await this.tasks.get(id);
    if (!found) return undefined;
    const { deleted: _d, updatedAt: _u, ...task } = found;
    return task;
  }

  /** Saves a game's task and returns its id. Without id it is created (named `fallbackTitle` if it has no name). */
  async upsert(task: TaskInput, fallbackTitle: string): Promise<string> {
    const input = taskSchema.parse({ ...task, title: task.title || fallbackTitle });
    const current = task.id ? await this.tasks.get(task.id) : undefined;
    const id = task.id ?? randomUUID();
    const unchanged =
      current &&
      !current.deleted &&
      current.title === input.title &&
      current.instructions === input.instructions &&
      current.timer === input.timer &&
      current.seconds === input.seconds;
    if (!unchanged) await this.tasks.save(id, input);
    return id;
  }
}

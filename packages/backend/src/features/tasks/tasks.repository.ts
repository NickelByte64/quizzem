import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import type { TaskDoc, TaskInput, TaskListItem, TimerMode } from '@quizzem/shared';
import { KNEX, like, likePattern } from '../../core/db/knex.js';

export type StoredTask = TaskDoc & { deleted: boolean };

/** Storage interface; abstract class so it doubles as the Nest DI token. */
export abstract class TaskRepository {
  /** Newest first; without deleted ones. `q` searches name and instructions. */
  abstract list(q?: string): Promise<TaskListItem[]>;
  /** Deleted tasks are still found: games that use them keep working. */
  abstract get(id: string): Promise<StoredTask | undefined>;
  /** Creates or replaces (and un-deletes) the task with this id. */
  abstract save(id: string, task: TaskInput): Promise<void>;
  /** Hides it from the library. */
  abstract delete(id: string): Promise<boolean>;
}

type Row = Record<string, unknown>;

/** SQLite or Postgres via Knex. */
@Injectable()
export class KnexTaskRepository extends TaskRepository {
  constructor(@Inject(KNEX) private readonly db: Knex) {
    super();
  }

  async list(q?: string): Promise<TaskListItem[]> {
    const query = this.db('tasks').select('id', 'title', 'timer', 'updated_at').whereNull('deleted_at').orderBy('updated_at', 'desc').limit(500);
    if (q?.trim()) {
      const pattern = likePattern(q.trim());
      const op = like(this.db);
      query.where((w) => w.whereRaw(`title ${op} ? ESCAPE '\\'`, [pattern]).orWhereRaw(`instructions ${op} ? ESCAPE '\\'`, [pattern]));
    }
    return (await query).map((r: Row) => ({
      id: r.id as string,
      title: r.title as string,
      timer: r.timer as TimerMode,
      updatedAt: Number(r.updated_at),
    }));
  }

  async get(id: string): Promise<StoredTask | undefined> {
    const r = await this.db('tasks').where({ id }).first<Row | undefined>();
    return (
      r && {
        id: r.id as string,
        title: r.title as string,
        instructions: r.instructions as string,
        timer: r.timer as TimerMode,
        seconds: Number(r.seconds),
        updatedAt: Number(r.updated_at),
        deleted: r.deleted_at !== null,
      }
    );
  }

  async save(id: string, task: TaskInput): Promise<void> {
    const now = Date.now();
    const fields = { title: task.title, instructions: task.instructions, timer: task.timer, seconds: task.seconds, updated_at: now };
    await this.db('tasks')
      .insert({ id, ...fields, created_at: now })
      .onConflict('id')
      .merge({ ...fields, deleted_at: null });
  }

  async delete(id: string): Promise<boolean> {
    return (await this.db('tasks').where({ id }).whereNull('deleted_at').update({ deleted_at: Date.now() })) > 0;
  }
}

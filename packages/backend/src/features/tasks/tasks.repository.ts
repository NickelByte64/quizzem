import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import type { TaskDoc, TaskInput, TaskListItem, TimerMode } from '@quizzem/shared';
import { SQLITE } from '../../core/db/sqlite.js';

export type StoredTask = TaskDoc & { deleted: boolean };

/** Storage interface; abstract class so it doubles as the Nest DI token. Async so a Postgres version fits. */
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

@Injectable()
export class SqliteTaskRepository extends TaskRepository {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {
    super();
  }

  async list(q?: string): Promise<TaskListItem[]> {
    const search = q?.trim();
    const like = search ? `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : undefined;
    const sql = `SELECT id, title, timer, updated_at FROM tasks WHERE deleted_at IS NULL
      ${like ? `AND (title LIKE ? ESCAPE '\\' OR instructions LIKE ? ESCAPE '\\')` : ''} ORDER BY updated_at DESC LIMIT 500`;
    return this.db
      .prepare(sql)
      .all(...(like ? [like, like] : []))
      .map((r) => ({ id: r.id as string, title: r.title as string, timer: r.timer as TimerMode, updatedAt: r.updated_at as number }));
  }

  async get(id: string): Promise<StoredTask | undefined> {
    const r = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    return (
      r && {
        id: r.id as string,
        title: r.title as string,
        instructions: r.instructions as string,
        timer: r.timer as TimerMode,
        seconds: r.seconds as number,
        updatedAt: r.updated_at as number,
        deleted: r.deleted_at !== null,
      }
    );
  }

  async save(id: string, task: TaskInput): Promise<void> {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO tasks (id, title, instructions, timer, seconds, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET title = excluded.title, instructions = excluded.instructions, timer = excluded.timer,
           seconds = excluded.seconds, updated_at = excluded.updated_at, deleted_at = NULL`,
      )
      .run(id, task.title, task.instructions, task.timer, task.seconds, now, now);
  }

  async delete(id: string): Promise<boolean> {
    return this.db.prepare('UPDATE tasks SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL').run(Date.now(), id).changes > 0;
  }
}

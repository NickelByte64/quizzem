import type { DatabaseSync } from 'node:sqlite';
import { Inject, Injectable } from '@nestjs/common';
import type { MediaRef, QuestionDoc, QuestionInput, QuestionListItem, QuestionQuery, QuestionType } from '@quizzem/shared';
import { SQLITE } from '../../core/db/sqlite.js';

export type StoredQuestion = QuestionDoc & { deleted: boolean };

/** Storage interface; abstract class so it doubles as the Nest DI token. Async so a Postgres version fits. */
export abstract class QuestionRepository {
  /** Newest first; without deleted ones. */
  abstract list(query: QuestionQuery): Promise<QuestionListItem[]>;
  /** Deleted questions are still found: games that use them keep working. */
  abstract getMany(ids: string[]): Promise<Map<string, StoredQuestion>>;
  /** Creates or replaces (and un-deletes) the question with this id. */
  abstract save(id: string, question: QuestionInput): Promise<void>;
  /** Hides it from the bank. */
  abstract delete(id: string): Promise<boolean>;
}

type Row = Record<string, unknown>;

@Injectable()
export class SqliteQuestionRepository extends QuestionRepository {
  constructor(@Inject(SQLITE) private readonly db: DatabaseSync) {
    super();
  }

  async list({ q, type }: QuestionQuery): Promise<QuestionListItem[]> {
    const where = ['deleted_at IS NULL'];
    const params: string[] = [];
    if (type) {
      where.push('type = ?');
      params.push(type);
    }
    if (q?.trim()) {
      const like = `%${q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      where.push(`(prompt LIKE ? ESCAPE '\\' OR data_json LIKE ? ESCAPE '\\')`);
      params.push(like, like);
    }
    return this.db
      .prepare(
        `SELECT id, type, prompt, media_json, updated_at FROM questions WHERE ${where.join(' AND ')} ORDER BY updated_at DESC LIMIT 500`,
      )
      .all(...params)
      .map((r) => ({
        id: r.id as string,
        type: r.type as QuestionType,
        prompt: r.prompt as string,
        hasMedia: !!r.media_json,
        updatedAt: r.updated_at as number,
      }));
  }

  async getMany(ids: string[]): Promise<Map<string, StoredQuestion>> {
    const stmt = this.db.prepare('SELECT * FROM questions WHERE id = ?');
    const found = new Map<string, StoredQuestion>();
    for (const id of new Set(ids)) {
      const row = stmt.get(id);
      if (row) found.set(id, toStored(row));
    }
    return found;
  }

  async save(id: string, question: QuestionInput): Promise<void> {
    const { type, prompt, media, id: _id, ...data } = question as QuestionInput & { id?: string };
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO questions (id, type, prompt, media_json, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET type = excluded.type, prompt = excluded.prompt, media_json = excluded.media_json,
           data_json = excluded.data_json, updated_at = excluded.updated_at, deleted_at = NULL`,
      )
      .run(id, type, prompt, media ? JSON.stringify(media) : null, JSON.stringify(data), now, now);
  }

  async delete(id: string): Promise<boolean> {
    return this.db.prepare('UPDATE questions SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL').run(Date.now(), id).changes > 0;
  }
}

function toStored(r: Row): StoredQuestion {
  const media = r.media_json ? (JSON.parse(r.media_json as string) as MediaRef) : undefined;
  return {
    ...(JSON.parse(r.data_json as string) as object),
    id: r.id as string,
    type: r.type as QuestionType,
    prompt: r.prompt as string,
    ...(media ? { media } : {}),
    updatedAt: r.updated_at as number,
    deleted: r.deleted_at !== null,
  } as StoredQuestion;
}

import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import type { MediaRef, QuestionDoc, QuestionInput, QuestionListItem, QuestionQuery, QuestionType } from '@quizzem/shared';
import { KNEX, like, likePattern } from '../../core/db/knex.js';

export type StoredQuestion = QuestionDoc & { deleted: boolean };

/** Storage interface; abstract class so it doubles as the Nest DI token. */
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

/** SQLite or Postgres via Knex. */
@Injectable()
export class KnexQuestionRepository extends QuestionRepository {
  constructor(@Inject(KNEX) private readonly db: Knex) {
    super();
  }

  async list({ q, type, category, level }: QuestionQuery): Promise<QuestionListItem[]> {
    const query = this.db('questions')
      .select('id', 'type', 'prompt', 'media_json', 'category_id', 'level', 'updated_at')
      .whereNull('deleted_at')
      .orderBy('updated_at', 'desc')
      .limit(500);
    if (type) query.where({ type });
    if (category === 'none') query.whereNull('category_id');
    else if (category) query.where({ category_id: category });
    if (level) query.where({ level });
    if (q?.trim()) {
      const pattern = likePattern(q.trim());
      const op = like(this.db);
      query.where((w) => w.whereRaw(`prompt ${op} ? ESCAPE '\\'`, [pattern]).orWhereRaw(`data_json ${op} ? ESCAPE '\\'`, [pattern]));
    }
    return (await query).map((r: Row) => ({
      id: r.id as string,
      type: r.type as QuestionType,
      prompt: r.prompt as string,
      hasMedia: !!r.media_json,
      ...(r.category_id ? { categoryId: r.category_id as string } : {}),
      level: Number(r.level),
      updatedAt: Number(r.updated_at),
    }));
  }

  async getMany(ids: string[]): Promise<Map<string, StoredQuestion>> {
    const found = new Map<string, StoredQuestion>();
    if (ids.length === 0) return found;
    for (const row of await this.db('questions').whereIn('id', [...new Set(ids)])) found.set(row.id as string, toStored(row as Row));
    return found;
  }

  async save(id: string, question: QuestionInput): Promise<void> {
    const { type, prompt, media, categoryId, level, id: _id, ...data } = question as QuestionInput & { id?: string };
    const now = Date.now();
    const fields = {
      type,
      prompt,
      media_json: media ? JSON.stringify(media) : null,
      data_json: JSON.stringify(data),
      category_id: categoryId ?? null,
      level,
      updated_at: now,
    };
    await this.db('questions')
      .insert({ id, ...fields, created_at: now })
      .onConflict('id')
      .merge({ ...fields, deleted_at: null });
  }

  async delete(id: string): Promise<boolean> {
    return (await this.db('questions').where({ id }).whereNull('deleted_at').update({ deleted_at: Date.now() })) > 0;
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
    ...(r.category_id ? { categoryId: r.category_id as string } : {}),
    level: Number(r.level),
    updatedAt: Number(r.updated_at),
    deleted: r.deleted_at !== null,
  } as StoredQuestion;
}

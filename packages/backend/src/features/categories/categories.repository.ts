import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import type { CategoryDoc, CategoryInput } from '@quizzem/shared';
import { KNEX } from '../../core/db/knex.js';

export type StoredCategory = CategoryDoc & { deleted: boolean };

/** Storage interface; abstract class so it doubles as the Nest DI token. */
export abstract class CategoryRepository {
  /** In the host's order; without deleted ones. */
  abstract list(): Promise<CategoryDoc[]>;
  /** Deleted categories are still found: boards and questions that use them keep their name. */
  abstract getMany(ids: string[]): Promise<Map<string, StoredCategory>>;
  /** Creates (at the end) or replaces (and un-deletes) the category with this id. */
  abstract save(id: string, category: CategoryInput): Promise<void>;
  abstract delete(id: string): Promise<boolean>;
}

type Row = Record<string, unknown>;

/** SQLite or Postgres via Knex. */
@Injectable()
export class KnexCategoryRepository extends CategoryRepository {
  constructor(@Inject(KNEX) private readonly db: Knex) {
    super();
  }

  async list(): Promise<CategoryDoc[]> {
    const rows = await this.db('categories')
      .whereNull('deleted_at')
      .orderBy([{ column: 'position' }, { column: 'name' }]);
    return rows.map((r: Row) => {
      const { deleted: _d, ...doc } = toStored(r);
      return doc;
    });
  }

  async getMany(ids: string[]): Promise<Map<string, StoredCategory>> {
    const found = new Map<string, StoredCategory>();
    if (ids.length === 0) return found;
    for (const row of await this.db('categories').whereIn('id', [...new Set(ids)])) found.set(row.id as string, toStored(row as Row));
    return found;
  }

  async save(id: string, category: CategoryInput): Promise<void> {
    const now = Date.now();
    const fields = { name: category.name, color: category.color, emoji: category.emoji ?? null, updated_at: now };
    const last = await this.db('categories').max('position as n').first();
    await this.db('categories')
      .insert({ id, ...fields, position: Number(last?.n ?? -1) + 1, created_at: now })
      .onConflict('id')
      .merge({ ...fields, deleted_at: null });
  }

  async delete(id: string): Promise<boolean> {
    return (await this.db('categories').where({ id }).whereNull('deleted_at').update({ deleted_at: Date.now() })) > 0;
  }
}

function toStored(r: Row): StoredCategory {
  return {
    id: r.id as string,
    name: r.name as string,
    color: r.color as string,
    ...(r.emoji ? { emoji: r.emoji as string } : {}),
    updatedAt: Number(r.updated_at),
    deleted: r.deleted_at !== null,
  };
}

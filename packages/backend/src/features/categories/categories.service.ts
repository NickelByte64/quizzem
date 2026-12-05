import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Category, CategoryDoc, CategoryInput } from '@quizzem/shared';
import { CategoryRepository } from './categories.repository.js';

/** Question categories. Questions and boards reference them by id. */
@Injectable()
export class CategoriesService {
  constructor(private readonly categories: CategoryRepository) {}

  list(): Promise<CategoryDoc[]> {
    return this.categories.list();
  }

  /** undefined if missing or deleted. */
  async get(id: string): Promise<CategoryDoc | undefined> {
    const found = (await this.categories.getMany([id])).get(id);
    if (!found || found.deleted) return undefined;
    const { deleted: _d, ...doc } = found;
    return doc;
  }

  async create(input: CategoryInput): Promise<CategoryDoc> {
    const id = randomUUID();
    await this.categories.save(id, input);
    return (await this.get(id))!;
  }

  async update(id: string, input: CategoryInput): Promise<CategoryDoc | undefined> {
    if (!(await this.get(id))) return undefined;
    await this.categories.save(id, input);
    return this.get(id);
  }

  /** Hides it from lists; questions and boards keep it. */
  delete(id: string): Promise<boolean> {
    return this.categories.delete(id);
  }

  // ---- for shows and imports ----

  /** The categories with these ids, in order, also deleted ones. Unknown ids are skipped. */
  async resolve(ids: string[]): Promise<Category[]> {
    const found = await this.categories.getMany(ids);
    return ids.flatMap((id) => {
      const c = found.get(id);
      return c ? [{ id: c.id, name: c.name, color: c.color, ...(c.emoji ? { emoji: c.emoji } : {}) }] : [];
    });
  }

  /**
   * Categories from another installation (an imported show) → ids here: same id and name, else same name
   * (ignoring case), else created. Returns old id → id here.
   */
  async adopt(incoming: Category[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (incoming.length === 0) return map;
    const sameId = await this.categories.getMany(incoming.map((c) => c.id));
    const byName = new Map((await this.list()).map((c) => [c.name.toLowerCase(), c.id]));
    for (const c of incoming) {
      if (map.has(c.id)) continue;
      const local = sameId.get(c.id);
      const key = c.name.toLowerCase();
      let id = local && local.name.toLowerCase() === key ? local.id : byName.get(key);
      if (!id) {
        id = (await this.create({ name: c.name, color: c.color, emoji: c.emoji })).id;
        byName.set(key, id);
      }
      map.set(c.id, id);
    }
    return map;
  }
}

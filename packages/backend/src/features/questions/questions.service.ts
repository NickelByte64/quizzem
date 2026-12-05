import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  type QuestionBody,
  type QuestionDoc,
  type QuestionInput,
  type QuestionListItem,
  type QuestionQuery,
  type QuestionType,
  questionBodySchemas,
} from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { QuestionRepository, type StoredQuestion } from './questions.repository.js';

/** The question bank. Shows reference questions by id (see ShowsService). */
@Injectable()
export class QuestionsService {
  constructor(private readonly questions: QuestionRepository) {}

  list(query: QuestionQuery): Promise<QuestionListItem[]> {
    return this.questions.list(query);
  }

  /** undefined if missing or deleted. */
  async get(id: string): Promise<QuestionDoc | undefined> {
    const found = (await this.questions.getMany([id])).get(id);
    if (!found || found.deleted) return undefined;
    const { deleted: _deleted, ...doc } = found;
    return doc as QuestionDoc;
  }

  async create(input: QuestionInput): Promise<QuestionDoc> {
    const id = randomUUID();
    await this.questions.save(id, input);
    return (await this.get(id))!;
  }

  /** undefined if missing. The type can't change: games of that type use the question. */
  async update(id: string, input: QuestionInput): Promise<QuestionDoc | undefined> {
    const current = await this.get(id);
    if (!current) return undefined;
    if (current.type !== input.type) throw new AppError("A question's type can't change.");
    await this.questions.save(id, input);
    return this.get(id);
  }

  async duplicate(id: string): Promise<QuestionDoc | undefined> {
    const current = await this.get(id);
    if (!current) return undefined;
    const { id: _id, updatedAt: _u, ...input } = current;
    return this.create(input as QuestionInput);
  }

  delete(id: string): Promise<boolean> {
    return this.questions.delete(id);
  }

  // ---- for games (ShowsService) ----

  /** Questions of a game, in order, with their ids. Missing ones or ones of another type are skipped. */
  async resolve<T extends QuestionType>(type: T, ids: string[]): Promise<QuestionBody<T>[]> {
    const found = await this.questions.getMany(ids);
    return ids.flatMap((id) => {
      const q = found.get(id);
      if (!q || q.type !== type) return [];
      const { type: _t, updatedAt: _u, deleted: _d, ...body } = q;
      return [body as unknown as QuestionBody<T>];
    });
  }

  /**
   * Saves a game's questions into the bank and returns their ids, in order.
   * Without id (or with the id of a question of another type) a question is created. Unchanged ones are not written.
   */
  async upsertAll<T extends QuestionType>(type: T, questions: QuestionBody<T>[]): Promise<string[]> {
    const found = await this.questions.getMany(questions.flatMap((q) => (q.id ? [q.id] : [])));
    const ids: string[] = [];
    for (const q of questions) {
      const current = q.id ? found.get(q.id) : undefined;
      const keep = !!q.id && (!current || current.type === type) && !ids.includes(q.id);
      const id = keep ? q.id! : randomUUID();
      const input = { ...questionBodySchemas[type].parse(q), id: undefined, type } as unknown as QuestionInput;
      if (!keep || !current || current.deleted || !same(current, input)) await this.questions.save(id, input);
      ids.push(id);
    }
    return ids;
  }
}

/** Same content (ignores id and timestamps). */
function same(stored: StoredQuestion, input: QuestionInput): boolean {
  const { id: _i, updatedAt: _u, deleted: _d, ...a } = stored;
  const { id: _j, ...b } = input as QuestionInput & { id?: string };
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

function canonical(o: object): object {
  return Object.fromEntries(
    Object.entries(o)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

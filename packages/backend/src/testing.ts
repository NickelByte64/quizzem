import knex, { type Knex } from 'knex';
import ClientPgLite from 'knex-pglite';
import { createKnex } from './core/db/knex.js';
import { migrationSource } from './core/db/migrations/index.js';
import { KnexCategoryRepository } from './features/categories/categories.repository.js';
import { CategoriesService } from './features/categories/categories.service.js';
import { KnexQuestionRepository } from './features/questions/questions.repository.js';
import { QuestionsService } from './features/questions/questions.service.js';
import { KnexShowRepository } from './features/shows/shows.repository.js';
import { ShowsService } from './features/shows/shows.service.js';
import { KnexTaskRepository } from './features/tasks/tasks.repository.js';
import { TasksService } from './features/tasks/tasks.service.js';

/** Tests only. Database tests run on both: SQLite (the app) and Postgres (PGlite, in-process; the web app). */
export const DIALECTS = ['sqlite', 'postgres'] as const;
export type Dialect = (typeof DIALECTS)[number];

/** knex-pglite 0.14 names `.delete()` "DEL" instead of "DELETE", so Knex returns no row count. Real `pg` is fine. */
class PgLiteClient extends ClientPgLite {
  processResponse(obj: { method?: string }, runner: unknown) {
    return (ClientPgLite.prototype as unknown as { processResponse: (o: unknown, r: unknown) => unknown }).processResponse.call(
      this,
      obj.method === 'del' ? { ...obj, method: 'delete' } : obj,
      runner,
    );
  }
}

let postgres: Knex | undefined;

/** An empty, migrated database. SQLite: a new in-memory one. Postgres: one PGlite per test file, reset (all migrations down and up). */
export async function testDb(dialect: Dialect): Promise<Knex> {
  if (dialect === 'sqlite') {
    const db = createKnex({ sqlite: ':memory:' });
    await db.migrate.latest({ migrationSource });
    return db;
  }
  postgres ??= knex({ client: PgLiteClient, dialect: 'postgres', connection: {} });
  await postgres.migrate.rollback({ migrationSource }, true);
  await postgres.migrate.latest({ migrationSource });
  return postgres;
}

/** Closes a database from `testDb` (the shared Postgres one stays open for the next test). */
export async function closeTestDb(db: Knex): Promise<void> {
  if (db !== postgres) await db.destroy();
}

/** The library services (categories, questions, tasks, shows) wired by hand on one database, like Nest does. */
export function library(db: Knex) {
  const questions = new QuestionsService(new KnexQuestionRepository(db));
  const tasks = new TasksService(new KnexTaskRepository(db));
  const categories = new CategoriesService(new KnexCategoryRepository(db));
  const shows = new ShowsService(new KnexShowRepository(db), questions, tasks, categories);
  return { categories, questions, tasks, shows };
}

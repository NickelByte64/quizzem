import knex, { type Knex } from 'knex';
import pg from 'pg';
import { adoptLegacySqlite } from './migrations/legacy.js';
import { migrationSource } from './migrations/index.js';
import { NodeSqliteClient } from './node-sqlite.client.js';

/** Nest token for the Knex instance. Only repositories use it. */
export const KNEX = Symbol('KNEX');

// Postgres returns BIGINT (our epoch-ms columns) and COUNT(*) as strings; they fit in a JS number.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type DbConfig = { postgres: string } | { sqlite: string };

/** `DATABASE_URL` (postgres://…) → Postgres, else the SQLite file. */
export function dbConfig(sqliteFile: string): DbConfig {
  const url = process.env.DATABASE_URL;
  return url && /^postgres(ql)?:/.test(url) ? { postgres: url } : { sqlite: sqliteFile };
}

export function createKnex(config: DbConfig): Knex {
  if ('postgres' in config) return knex({ client: 'pg', connection: config.postgres });
  return knex({ client: NodeSqliteClient as never, connection: { filename: config.sqlite }, useNullAsDefault: true });
}

/** Opens the database and brings its schema up to date (adopting databases from before Knex). */
export async function openDatabase(config: DbConfig): Promise<Knex> {
  const db = createKnex(config);
  if ('sqlite' in config) await adoptLegacySqlite(db);
  await db.migrate.latest({ migrationSource });
  return db;
}

/** `ILIKE` on Postgres; SQLite's `LIKE` is already case-insensitive (ASCII). */
export function like(db: Knex): string {
  return isPostgres(db) ? 'ILIKE' : 'LIKE';
}

export function isPostgres(db: Knex): boolean {
  return (db.client as { dialect: string }).dialect === 'postgresql';
}

/** `%text%` for LIKE with `\` as escape character (use `ESCAPE '\'`). */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

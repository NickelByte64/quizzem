import { DatabaseSync } from 'node:sqlite';
import { migrate } from './migrations.js';

/** Nest token for the open `DatabaseSync`. Only repositories use it. */
export const SQLITE = Symbol('SQLITE');

/** Opens (or creates) the database and brings its schema up to date. `:memory:` for tests. */
export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  // Crash-safe and lets reads run during writes.
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  return db;
}

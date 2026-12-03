import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './transaction.js';

/**
 * Append-only: never edit a migration that shipped, add a new one.
 * Portable SQL only (TEXT ids, INTEGER epoch ms, JSON as TEXT) so Postgres stays an option.
 */
export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE shows (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE teams (
        show_id TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
        id TEXT NOT NULL,
        position INTEGER NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        PRIMARY KEY (show_id, id)
      );
      CREATE TABLE games (
        id TEXT PRIMARY KEY,
        show_id TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL DEFAULT 'buzzer',
        config_json TEXT NOT NULL DEFAULT '{}'
      );
      CREATE TABLE matches (
        id TEXT PRIMARY KEY,
        show_id TEXT NOT NULL REFERENCES shows(id),
        state_json TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        ended_at INTEGER
      );
      CREATE INDEX games_show ON games (show_id, position);
      CREATE INDEX matches_open ON matches (ended_at, updated_at);
    `,
  },
  {
    // Deleted shows are only hidden: ended matches still reference them.
    version: 2,
    sql: `ALTER TABLE shows ADD COLUMN deleted_at INTEGER;`,
  },
  {
    // Uploaded files. The same file (hash) is stored once on disk but can have several rows.
    version: 3,
    sql: `
      CREATE TABLE media (
        id TEXT PRIMARY KEY,
        show_id TEXT,
        hash TEXT NOT NULL,
        file TEXT NOT NULL,
        mime TEXT NOT NULL,
        size INTEGER NOT NULL,
        name TEXT,
        created_at INTEGER NOT NULL
      );
    `,
  },
  {
    // Filled when a match ends, so the history list doesn't parse every state.
    version: 4,
    sql: `
      ALTER TABLE matches ADD COLUMN winner_team_id TEXT;
      ALTER TABLE matches ADD COLUMN summary_json TEXT;
    `,
  },
];

export function migrate(db: DatabaseSync): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version as number));
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    transaction(db, () => {
      db.exec(migration.sql);
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(migration.version, Date.now());
    });
  }
}

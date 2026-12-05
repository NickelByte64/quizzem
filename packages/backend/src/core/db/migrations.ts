import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './transaction.js';

/**
 * Append-only: never edit a migration that shipped, add a new one.
 * Portable SQL only (TEXT ids, INTEGER epoch ms, JSON as TEXT) so Postgres stays an option.
 * `up` runs after `sql` for data changes that need code.
 */
export const MIGRATIONS: { version: number; sql: string; up?: (db: DatabaseSync) => void }[] = [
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
  {
    // Question bank and task library: games reference them by id instead of holding copies.
    version: 5,
    sql: `
      CREATE TABLE questions (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        prompt TEXT NOT NULL,
        media_json TEXT,
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER
      );
      CREATE TABLE tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        instructions TEXT NOT NULL,
        timer TEXT NOT NULL,
        seconds INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER
      );
      CREATE INDEX questions_list ON questions (deleted_at, updated_at);
      CREATE INDEX tasks_list ON tasks (deleted_at, updated_at);
    `,
    up: moveGameContentToLibrary,
  },
];

const QUESTION_GAMES = new Set(['buzzer', 'choice', 'estimate', 'text']);

/** v5: questions and physical tasks inside game configs → own rows; configs keep `questionIds` / `taskId`. */
function moveGameContentToLibrary(db: DatabaseSync): void {
  const now = Date.now();
  const insertQuestion = db.prepare(
    'INSERT INTO questions (id, type, prompt, media_json, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const insertTask = db.prepare(
    'INSERT INTO tasks (id, title, instructions, timer, seconds, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const updateGame = db.prepare('UPDATE games SET config_json = ? WHERE id = ?');
  for (const game of db.prepare('SELECT id, title, type, config_json FROM games').all()) {
    let config: Record<string, unknown>;
    try {
      config = JSON.parse(game.config_json as string) as Record<string, unknown>;
    } catch {
      config = {};
    }
    if (QUESTION_GAMES.has(game.type as string)) {
      const { questions, ...rest } = config;
      const questionIds = (Array.isArray(questions) ? questions : []).map((q: Record<string, unknown>) => {
        const { id: _id, prompt, media, ...data } = q && typeof q === 'object' ? q : {};
        const id = randomUUID();
        const json = media ? JSON.stringify(media) : null;
        insertQuestion.run(id, game.type as string, typeof prompt === 'string' ? prompt : '', json, JSON.stringify(data), now, now);
        return id;
      });
      updateGame.run(JSON.stringify({ ...rest, questionIds }), game.id as string);
    } else if (game.type === 'physical') {
      const { instructions, timer, seconds, ...rest } = config;
      const taskId = randomUUID();
      insertTask.run(
        taskId,
        game.title as string,
        typeof instructions === 'string' ? instructions : '',
        typeof timer === 'string' ? timer : 'none',
        typeof seconds === 'number' ? seconds : 60,
        now,
        now,
      );
      updateGame.run(JSON.stringify({ ...rest, taskId }), game.id as string);
    }
  }
}

export function migrate(db: DatabaseSync): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version as number));
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    transaction(db, () => {
      db.exec(migration.sql);
      migration.up?.(db);
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(migration.version, Date.now());
    });
  }
}

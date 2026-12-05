import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DIALECTS, closeTestDb, testDb } from '../../testing.js';
import { createKnex, openDatabase } from './knex.js';
import { MIGRATION_NAMES } from './migrations/index.js';

describe.each(DIALECTS)('migrations (%s)', (dialect) => {
  it('create every table and are recorded', async () => {
    const db = await testDb(dialect);
    for (const table of ['shows', 'teams', 'games', 'matches', 'media', 'questions', 'tasks', 'categories']) {
      expect(await db.schema.hasTable(table)).toBe(true);
    }
    expect(await db('knex_migrations').orderBy('id').pluck('name')).toEqual(MIGRATION_NAMES);
    await closeTestDb(db);
  });

  it('epoch-ms times round-trip as numbers', async () => {
    const db = await testDb(dialect);
    const now = Date.now();
    await db('shows').insert({ id: 's', title: 'S', created_at: now, updated_at: now });
    expect((await db('shows').first())?.created_at).toBe(now);
    expect(Number((await db('shows').count('* as n').first())?.n)).toBe(1);
    await closeTestDb(db);
  });
});

describe('node:sqlite Knex client', () => {
  it('inserts, updates, rolls back failed transactions', async () => {
    const db = createKnex({ sqlite: ':memory:' });
    await db.schema.createTable('t', (t) => {
      t.increments('id');
      t.string('name');
    });
    expect(await db('t').insert({ name: 'a' })).toEqual([1]);
    expect(await db('t').where({ name: 'a' }).update({ name: 'b' })).toBe(1);
    await expect(
      db.transaction(async (trx) => {
        await trx('t').insert({ name: 'c' });
        throw new Error('nope');
      }),
    ).rejects.toThrow('nope');
    expect(await db('t').pluck('name')).toEqual(['b']);
    await db.destroy();
  });
});

describe('databases from before Knex', () => {
  let dir: string;
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'quizzem-db-'))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('a v1 SQLite database is upgraded and its game content moved to the library', async () => {
    const file = join(dir, 'old.db');
    const old = new DatabaseSync(file);
    old.exec(`
      CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL);
      INSERT INTO schema_migrations VALUES (1, 0);
      CREATE TABLE shows (id TEXT PRIMARY KEY, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE teams (show_id TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE, id TEXT NOT NULL, position INTEGER NOT NULL,
        name TEXT NOT NULL, color TEXT NOT NULL, PRIMARY KEY (show_id, id));
      CREATE TABLE games (id TEXT PRIMARY KEY, show_id TEXT NOT NULL REFERENCES shows(id) ON DELETE CASCADE, position INTEGER NOT NULL,
        title TEXT NOT NULL, description TEXT, type TEXT NOT NULL DEFAULT 'buzzer', config_json TEXT NOT NULL DEFAULT '{}');
      CREATE TABLE matches (id TEXT PRIMARY KEY, show_id TEXT NOT NULL REFERENCES shows(id), state_json TEXT NOT NULL,
        started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, ended_at INTEGER);
      INSERT INTO shows VALUES ('s', 'S', 0, 0);
    `);
    const game = old.prepare('INSERT INTO games (id, show_id, position, title, type, config_json) VALUES (?, ?, ?, ?, ?, ?)');
    game.run('g1', 's', 0, 'Quiz', 'choice', JSON.stringify({ questions: [{ prompt: 'Q', options: ['a', 'b'], correct: 1 }], timeLimitSec: 20 }));
    game.run('g2', 's', 1, 'Run', 'physical', JSON.stringify({ instructions: 'Go', timer: 'countdown', seconds: 30, rounds: 2 }));
    old.close();

    const db = await openDatabase({ sqlite: file });
    expect(await db.schema.hasTable('schema_migrations')).toBe(false);
    expect(await db.schema.hasColumn('shows', 'deleted_at')).toBe(true);
    expect(await db.schema.hasColumn('matches', 'summary_json')).toBe(true);
    const configs = (await db('games').orderBy('position').pluck('config_json')).map((c: string) => JSON.parse(c));
    const question = await db('questions').first();
    expect(configs[0]).toEqual({ questionIds: [question.id], timeLimitSec: 20 });
    expect(question).toMatchObject({ type: 'choice', prompt: 'Q', data_json: JSON.stringify({ options: ['a', 'b'], correct: 1 }) });
    const task = await db('tasks').first();
    expect(configs[1]).toEqual({ taskId: task.id, rounds: 2 });
    expect(task).toMatchObject({ title: 'Run', instructions: 'Go', timer: 'countdown', seconds: 30 });
    await db.destroy();

    // Opening again changes nothing.
    const again = await openDatabase({ sqlite: file });
    expect(await again('questions').count('* as n').first()).toEqual({ n: 1 });
    await again.destroy();
  });
});

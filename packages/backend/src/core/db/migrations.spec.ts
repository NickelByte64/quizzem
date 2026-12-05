import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, migrate } from './migrations.js';
import { transaction } from './transaction.js';

describe('migrations', () => {
  it('run once', () => {
    const db = new DatabaseSync(':memory:');
    migrate(db);
    migrate(db);
    const versions = db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version);
    expect(versions).toEqual(MIGRATIONS.map((m) => m.version));
    db.close();
  });

  it('v5 moves questions and physical tasks out of game configs', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)');
    for (const m of MIGRATIONS.filter((m) => m.version < 5)) {
      transaction(db, () => {
        db.exec(m.sql);
        db.prepare('INSERT INTO schema_migrations VALUES (?, 0)').run(m.version);
      });
    }
    db.exec(`INSERT INTO shows (id, title, created_at, updated_at) VALUES ('s', 'S', 0, 0)`);
    const game = db.prepare('INSERT INTO games (id, show_id, position, title, type, config_json) VALUES (?, ?, ?, ?, ?, ?)');
    game.run('g1', 's', 0, 'Quiz', 'choice', JSON.stringify({ questions: [{ prompt: 'Q', options: ['a', 'b'], correct: 1 }], timeLimitSec: 20 }));
    game.run('g2', 's', 1, 'Run', 'physical', JSON.stringify({ instructions: 'Go', timer: 'countdown', seconds: 30, rounds: 2 }));

    migrate(db);

    const configs = db.prepare('SELECT config_json FROM games ORDER BY position').all().map((r) => JSON.parse(r.config_json as string));
    const question = db.prepare('SELECT * FROM questions').get()!;
    expect(configs[0]).toEqual({ questionIds: [question.id], timeLimitSec: 20 });
    expect(question).toMatchObject({ type: 'choice', prompt: 'Q', data_json: JSON.stringify({ options: ['a', 'b'], correct: 1 }) });
    const task = db.prepare('SELECT * FROM tasks').get()!;
    expect(configs[1]).toEqual({ taskId: task.id, rounds: 2 });
    expect(task).toMatchObject({ title: 'Run', instructions: 'Go', timer: 'countdown', seconds: 30 });
    db.close();
  });
});

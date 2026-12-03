import type { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, migrate } from './migrations.js';
import { SqliteMatchRepository, SqliteShowRepository } from './sqlite-repositories.js';
import { openDatabase } from './sqlite.js';

const newShow = {
  title: 'Night',
  teams: [
    { id: 'red', name: 'Red', color: '#f00' },
    { id: 'blue', name: 'Blue', color: '#00f' },
  ],
  games: [{ title: 'One', description: 'first' }, { title: 'Two' }],
};

describe('SQLite repositories', () => {
  let db: DatabaseSync;
  let shows: SqliteShowRepository;
  let matches: SqliteMatchRepository;
  beforeEach(() => {
    db = openDatabase(':memory:');
    shows = new SqliteShowRepository(db);
    matches = new SqliteMatchRepository(db);
  });
  afterEach(() => db.close());

  it('migrations run once', () => {
    migrate(db);
    const versions = db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version);
    expect(versions).toEqual(MIGRATIONS.map((m) => m.version));
  });

  it('stores and reads a show in order', async () => {
    const created = await shows.create(newShow);
    expect(created).toMatchObject({
      title: 'Night',
      teams: newShow.teams,
      games: [
        { title: 'One', description: 'first', type: 'buzzer' },
        { title: 'Two', description: undefined, type: 'buzzer' },
      ],
    });
    expect(await shows.list()).toEqual([{ id: created.id, title: 'Night' }]);
    expect(await shows.get('nope')).toBeUndefined();
  });

  it('finds the latest open match and saves its state', async () => {
    const show = await shows.create(newShow);
    const state = { title: 'Night' } as never;
    const old = await matches.create(show.id, state);
    const current = await matches.create(show.id, state);
    await matches.saveState(current.id, { title: 'changed' } as never);
    await matches.end(old.id);

    const open = await matches.findOpen();
    expect(open?.id).toBe(current.id);
    expect(open?.state).toEqual({ title: 'changed' });

    await matches.end(current.id);
    expect(await matches.findOpen()).toBeUndefined();
  });
});

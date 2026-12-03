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
    expect(await shows.list()).toEqual([{ id: created.id, title: 'Night', games: 2, updatedAt: expect.any(Number) }]);
    expect(await shows.get('nope')).toBeUndefined();
  });

  it('updates a show and keeps its own game ids', async () => {
    const show = await shows.create(newShow);
    const [one] = show.games;
    const updated = await shows.update(show.id, {
      title: 'Renamed',
      teams: [{ id: 'blue', name: 'Blue', color: '#00f' }],
      games: [{ title: 'New' }, { ...one, title: 'One again' }, { id: 'foreign', title: 'X' }],
    });
    expect(updated?.title).toBe('Renamed');
    expect(updated?.teams.map((t) => t.id)).toEqual(['blue']);
    expect(updated?.games.map((g) => g.title)).toEqual(['New', 'One again', 'X']);
    expect(updated?.games[1].id).toBe(one.id);
    expect(updated?.games[2].id).not.toBe('foreign');
    expect(await shows.update('nope', newShow)).toBeUndefined();
  });

  it('ended matches: summary from the state, listed newest first, deletable', async () => {
    const show = await shows.create(newShow);
    const teams = [
      { id: 'red', name: 'Red', color: '#f00', score: 3 },
      { id: 'blue', name: 'Blue', color: '#00f', score: 3 },
    ];
    const tie = await matches.create(show.id, { title: 'Night', teams } as never);
    const open = await matches.create(show.id, { title: 'Night', teams } as never);
    await matches.end(tie.id);

    const [item] = await matches.listEnded();
    expect(item).toMatchObject({ id: tie.id, summary: { title: 'Night', teams } });
    expect(item.summary.winnerTeamId).toBeUndefined();
    expect((await matches.getEnded(tie.id))?.state).toMatchObject({ title: 'Night' });
    expect(await matches.getEnded(open.id)).toBeUndefined();

    expect(await matches.delete(open.id)).toBe(false);
    expect(await matches.delete(tie.id)).toBe(true);
    expect(await matches.listEnded()).toEqual([]);
  });

  it('deleting hides a show but keeps its matches', async () => {
    const show = await shows.create(newShow);
    await matches.create(show.id, {} as never);
    expect(await shows.delete(show.id)).toBe(true);
    expect(await shows.delete(show.id)).toBe(false);
    expect(await shows.get(show.id)).toBeUndefined();
    expect(await shows.list()).toEqual([]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM matches').get()).toEqual({ n: 1 });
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

import { Logger } from '@nestjs/common';
import type { Knex } from 'knex';
import { DIALECTS, closeTestDb, library, testDb } from '../../testing.js';
import { KnexMatchRepository } from './match.repository.js';
import { MatchService, SAVE_DELAY_MS } from './match.service.js';
import { ShowService } from './show.service.js';

const booted: MatchService[] = [];

/** One "process": services on a shared database. A second boot = a restart. */
async function boot(db: Knex) {
  const show = new ShowService();
  const match = new MatchService(show, library(db).shows, new KnexMatchRepository(db));
  booted.push(match);
  await match.onModuleInit();
  return { show, match };
}

describe.each(DIALECTS)('MatchService (%s)', (dialect) => {
  let db: Knex;
  beforeEach(async () => {
    process.env.SHOW_FILE = 'data/show.json';
    db = await testDb(dialect);
  });
  afterEach(async () => {
    // Pending saves must not outlive the test's database.
    await Promise.all(booted.splice(0).map((m) => m.flush()));
    await closeTestDb(db);
  });

  it('imports the starter show into an empty database', async () => {
    const { show } = await boot(db);
    expect(show.getState().title).toBe('Quizzem Game Night');
    expect(show.getState().games[2].points).toBe(3);
  });

  it('restart keeps scores, game and players (marked offline)', async () => {
    const first = await boot(db);
    const ann = first.show.join('Ann', 'red');
    first.show.setGame(2);
    first.show.winGame('red');
    await first.match.beforeApplicationShutdown();

    const { show } = await boot(db);
    const state = show.getState();
    expect(state.currentGameIndex).toBe(2);
    expect(state.teams.find((t) => t.id === 'red')?.score).toBe(3);
    expect(state.players).toEqual([{ ...ann, connected: false }]);
    expect(show.hasPlayer(ann.id)).toBe(true);
  });

  it('tells the host when a save fails, and clears it after the next one works', async () => {
    const { show, match } = await boot(db);
    const fail = vi.spyOn(KnexMatchRepository.prototype, 'saveState').mockRejectedValueOnce(new Error('SQLITE_FULL: disk full'));
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    show.join('Ann', 'red');
    await match.flush();
    expect(show.viewFor({ role: 'host' }).saveProblem).toContain('SQLITE_FULL');
    expect(show.viewFor({ role: 'screen' }).saveProblem).toBeUndefined();
    show.join('Bob', 'red');
    await match.flush();
    expect(show.viewFor({ role: 'host' }).saveProblem).toBeUndefined();
    fail.mockRestore();
    errors.mockRestore();
  });

  it('saves changes on its own shortly after they happen', async () => {
    vi.useFakeTimers();
    const first = await boot(db);
    first.show.join('Ann', 'red');
    vi.advanceTimersByTime(SAVE_DELAY_MS);
    vi.useRealTimers();
    await first.match.flush();

    const { show } = await boot(db); // no shutdown flush this time, like a crash
    expect(show.getState().players).toHaveLength(1);
  });

  it('new match: fresh scores, same players, old match ended', async () => {
    const { show, match } = await boot(db);
    show.join('Ann', 'red');
    show.winGame('red');
    await Promise.all([match.newMatch(), match.newMatch()]); // double click

    expect(show.getState().teams.every((t) => t.score === 0)).toBe(true);
    expect(show.getState().players).toHaveLength(1);
    expect(Number((await db('matches').count('* as n').first())?.n)).toBe(2);
    expect(Number((await db('matches').whereNull('ended_at').count('* as n').first())?.n)).toBe(1);
  });

  it('new match with another show: players of missing teams are removed', async () => {
    const { show, match } = await boot(db);
    const repo = library(db).shows;
    const ann = show.join('Ann', 'red');
    show.join('Bob', 'blue');
    const other = await repo.create({
      title: 'Other',
      teams: [{ id: 'red', name: 'Reds', color: '#f00' }],
      games: [{ title: 'Only', type: 'physical', config: {} }],
    });
    await match.newMatch(other.id);

    expect(match.currentShowId).toBe(other.id);
    expect(show.getState().title).toBe('Other');
    expect(show.getState().players.map((p) => p.id)).toEqual([ann.id]);
    await expect(match.newMatch('nope')).rejects.toThrow('Show not found.');
  });

  it('end match: final scores kept in history, nothing changes anymore, next start uses the same show', async () => {
    const { show, match } = await boot(db);
    show.winGame('red');
    await match.endMatch();

    expect(show.viewFor({ role: 'screen' }).ended).toBe(true);
    expect(() => show.winGame('blue')).toThrow('The match has ended');
    await expect(match.endMatch()).rejects.toThrow('already ended');

    const repo = new KnexMatchRepository(db);
    const [ended] = await repo.listEnded();
    expect(ended.summary).toMatchObject({ title: 'Quizzem Game Night', winnerTeamId: 'red' });
    expect(ended.summary.teams.find((t) => t.id === 'red')?.score).toBe(1);

    // After a restart a new match of the same show begins.
    const next = await boot(db);
    expect(next.show.getState().ended).toBeUndefined();
    expect(next.match.currentShowId).toBe(ended.showId);

    // A new match after ending doesn't end anything else.
    await match.newMatch();
    expect(show.getState().ended).toBeUndefined();
  });
});

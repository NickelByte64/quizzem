import type { Knex } from 'knex';
import type { BuzzerConfig, PhysicalConfig, ShowDoc } from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { DIALECTS, closeTestDb, library, testDb } from '../../testing.js';
import { blankShow } from './shows.service.js';

const valid = {
  title: ' Night ',
  teams: [
    { id: 'red', name: 'Red', color: '#ff0000' },
    { id: 'red', name: 'Also red', color: 'nope' },
  ],
  games: [
    { id: 'g1', title: 'Quiz', type: 'buzzer', config: { questions: [{ prompt: 'Q?', answer: 'A' }] } },
    { title: 'Guess', type: 'estimate', config: { questions: [{ prompt: 'How high?', answer: '330' }] } },
    { title: 'Run', type: 'physical', config: { task: { instructions: 'Go!' }, rounds: 2 } },
  ],
};

const questionsOf = (show: ShowDoc, game = 0) => (show.games[game].config as BuzzerConfig).questions;

describe.each(DIALECTS)('ShowsService (%s)', (dialect) => {
  let db: Knex;
  let lib: ReturnType<typeof library>;
  beforeEach(async () => {
    db = await testDb(dialect);
    lib = library(db);
  });
  afterEach(() => closeTestDb(db));

  it('trims, fills defaults and makes team ids unique', async () => {
    const show = await lib.shows.create(valid);
    expect(show.title).toBe('Night');
    expect(show.teams.map((t) => t.id)).toEqual(['red', 'team-2']);
    expect(show.teams[1].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(show.games[0]).toMatchObject({ type: 'buzzer' });
    expect(show.games[1].config).toMatchObject({ questions: [{ answer: 330 }], timeLimitSec: 20 });
  });

  it('says which game is wrong', async () => {
    const bad = { ...valid, games: [valid.games[0], { title: 'Pick', type: 'choice', config: { questions: [{ prompt: 'Q', options: ['a'] }] } }] };
    await expect(lib.shows.create(bad)).rejects.toThrow('Game 2 "Pick": Question 1: needs at least 2 options.');
    await expect(lib.shows.create({ ...valid, games: [{ title: 'X', type: 'poker' }] })).rejects.toThrow('unknown game type');
    await expect(lib.shows.create({ ...valid, teams: [] })).rejects.toThrow(AppError);
    await expect(lib.shows.create({ ...valid, title: '' })).rejects.toThrow('needs a title');
  });

  it('the blank show is valid', async () => {
    await expect(lib.shows.create(blankShow())).resolves.toMatchObject({ title: 'New show' });
  });

  it('puts questions and tasks into the library and references them', async () => {
    const show = await lib.shows.create(valid);
    const [q] = questionsOf(show);
    expect(q.id).toEqual(expect.any(String));
    expect(await lib.questions.get(q.id!)).toMatchObject({ type: 'buzzer', level: 1, prompt: 'Q?', answer: 'A' });
    const { task } = show.games[2].config as PhysicalConfig;
    expect(await lib.tasks.get(task.id!)).toMatchObject({ title: 'Run', instructions: 'Go!' });
    expect(await lib.questions.list({})).toHaveLength(2);

    // The stored game only holds ids.
    const stored = await db('games').select('config_json').where({ show_id: show.id }).orderBy('position');
    expect(JSON.parse(stored[0].config_json as string)).toEqual({
      questionIds: [q.id],
      answerSec: 0,
      wrong: 'lockout',
      earlyPoints: 0,
      winRule: expect.any(Object),
    });
  });

  it('a question used in two shows: editing the bank changes both', async () => {
    const a = await lib.shows.create(valid);
    const [q] = questionsOf(a);
    const b = await lib.shows.create({ ...valid, games: [{ title: 'Again', type: 'buzzer', config: { questions: [q] } }] });
    expect(questionsOf(b)[0].id).toBe(q.id);

    await lib.questions.update(q.id!, { type: 'buzzer', level: 1, prompt: 'New?', answer: 'B' });
    expect(questionsOf((await lib.shows.get(a.id))!)[0].prompt).toBe('New?');
    expect(questionsOf((await lib.shows.get(b.id))!)[0].prompt).toBe('New?');
  });

  it('saving unchanged questions does not touch them; deleted ones stay in the show', async () => {
    const show = await lib.shows.create(valid);
    const [q] = questionsOf(show);
    const before = (await lib.questions.get(q.id!))!.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    await lib.shows.update(show.id, show);
    expect((await lib.questions.get(q.id!))!.updatedAt).toBe(before);

    await lib.questions.delete(q.id!);
    expect(await lib.questions.list({})).toHaveLength(1);
    expect(questionsOf((await lib.shows.get(show.id))!)[0].id).toBe(q.id);
  });

  it('duplicate copies questions and tasks', async () => {
    const show = await lib.shows.create(valid);
    const copy = (await lib.shows.duplicate(show.id))!;
    expect(copy.title).toBe('Night (copy)');
    expect(questionsOf(copy)[0].id).not.toBe(questionsOf(show)[0].id);
    expect(questionsOf(copy)[0].prompt).toBe('Q?');
  });

  it('a show in use cannot be deleted', async () => {
    const show = await lib.shows.create(valid);
    lib.shows.setInUse(() => show.id);
    expect((await lib.shows.list())[0].inUse).toBe(true);
    await expect(lib.shows.delete(show.id)).rejects.toThrow('running match');
  });
});

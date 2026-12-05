import type { Knex } from 'knex';
import { DIALECTS, closeTestDb, library, testDb } from '../../testing.js';

describe.each(DIALECTS)('QuestionsService (%s)', (dialect) => {
  let db: Knex;
  let lib: ReturnType<typeof library>;
  beforeEach(async () => {
    db = await testDb(dialect);
    lib = library(db);
  });
  afterEach(() => closeTestDb(db));

  it('CRUD, search and filter', async () => {
    const q = await lib.questions.create({ type: 'estimate', prompt: 'How tall is 50% of it?', answer: 330, unit: 'm' });
    await lib.questions.create({ type: 'buzzer', prompt: 'Capital of France?', answer: 'Paris' });
    expect(await lib.questions.get(q.id)).toMatchObject({ prompt: 'How tall is 50% of it?', answer: 330, unit: 'm' });

    expect((await lib.questions.list({ q: 'paris' })).map((x) => x.type)).toEqual(['buzzer']);
    expect((await lib.questions.list({ q: '50%' })).map((x) => x.id)).toEqual([q.id]);
    expect(await lib.questions.list({ q: '%' })).toHaveLength(1);
    expect(await lib.questions.list({ type: 'estimate' })).toHaveLength(1);

    await expect(lib.questions.update(q.id, { type: 'buzzer', prompt: 'x', answer: '' })).rejects.toThrow("type can't change");
    expect(await lib.questions.update(q.id, { type: 'estimate', prompt: 'New', answer: 1 })).toMatchObject({ prompt: 'New' });
    expect((await lib.questions.duplicate(q.id))?.id).not.toBe(q.id);

    expect(await lib.questions.delete(q.id)).toBe(true);
    expect(await lib.questions.get(q.id)).toBeUndefined();
    expect(await lib.questions.update('nope', { type: 'text', prompt: 'x' })).toBeUndefined();
  });
});

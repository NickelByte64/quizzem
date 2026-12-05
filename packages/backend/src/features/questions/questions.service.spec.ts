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
    const q = await lib.questions.create({ type: 'estimate', level: 1, prompt: 'How tall is 50% of it?', answer: 330, unit: 'm' });
    await lib.questions.create({ type: 'buzzer', level: 1, prompt: 'Capital of France?', answer: 'Paris' });
    expect(await lib.questions.get(q.id)).toMatchObject({ prompt: 'How tall is 50% of it?', answer: 330, unit: 'm' });

    expect((await lib.questions.list({ q: 'paris' })).map((x) => x.type)).toEqual(['buzzer']);
    expect((await lib.questions.list({ q: '50%' })).map((x) => x.id)).toEqual([q.id]);
    expect(await lib.questions.list({ q: '%' })).toHaveLength(1);
    expect(await lib.questions.list({ type: 'estimate' })).toHaveLength(1);

    await expect(lib.questions.update(q.id, { type: 'buzzer', level: 1, prompt: 'x', answer: '' })).rejects.toThrow("type can't change");
    expect(await lib.questions.update(q.id, { type: 'estimate', level: 1, prompt: 'New', answer: 1 })).toMatchObject({ prompt: 'New' });
    expect((await lib.questions.duplicate(q.id))?.id).not.toBe(q.id);

    expect(await lib.questions.delete(q.id)).toBe(true);
    expect(await lib.questions.get(q.id)).toBeUndefined();
    expect(await lib.questions.update('nope', { type: 'text', level: 1, prompt: 'x' })).toBeUndefined();
  });

  it('category and level: stored, listed, filtered', async () => {
    const hard = await lib.questions.create({ type: 'buzzer', categoryId: 'category-science', level: 3, prompt: 'Hard?', answer: 'A' });
    await lib.questions.create({ type: 'buzzer', categoryId: 'category-music', level: 1, prompt: 'Easy?', answer: 'B' });
    const none = await lib.questions.create({ type: 'buzzer', level: 1, prompt: 'None?', answer: 'C' });
    expect(await lib.questions.get(hard.id)).toMatchObject({ categoryId: 'category-science', level: 3 });
    expect((await lib.questions.list({ category: 'category-science' })).map((x) => [x.id, x.level])).toEqual([[hard.id, 3]]);
    expect((await lib.questions.list({ category: 'none' })).map((x) => x.id)).toEqual([none.id]);
    expect(await lib.questions.list({ level: 1 })).toHaveLength(2);
    expect(await lib.questions.list({ category: 'category-music', level: 3 })).toHaveLength(0);
  });
});

describe.each(DIALECTS)('CategoriesService (%s)', (dialect) => {
  let db: Knex;
  let lib: ReturnType<typeof library>;
  beforeEach(async () => {
    db = await testDb(dialect);
    lib = library(db);
  });
  afterEach(() => closeTestDb(db));

  it('starts with the default categories; CRUD keeps deleted ones resolvable', async () => {
    const defaults = await lib.categories.list();
    expect(defaults.map((c) => c.name).slice(0, 3)).toEqual(['Science', 'Nature', 'Music']);
    const art = await lib.categories.create({ name: 'Art', color: '#123456', emoji: '🎨' });
    expect((await lib.categories.list()).at(-1)).toMatchObject({ id: art.id, name: 'Art' });
    expect(await lib.categories.update(art.id, { name: 'Arts', color: '#123456' })).toMatchObject({ name: 'Arts' });
    expect(await lib.categories.delete(art.id)).toBe(true);
    expect(await lib.categories.list()).toHaveLength(defaults.length);
    expect(await lib.categories.resolve([art.id, 'nope-nope'])).toEqual([{ id: art.id, name: 'Arts', color: '#123456' }]);
  });

  it('adopts categories of another installation by name', async () => {
    const map = await lib.categories.adopt([
      { id: 'elsewhere-1', name: 'science', color: '#000000' },
      { id: 'elsewhere-2', name: 'Cooking', color: '#000000' },
    ]);
    expect(map.get('elsewhere-1')).toBe('category-science');
    const cooking = map.get('elsewhere-2')!;
    expect(await lib.categories.get(cooking)).toMatchObject({ name: 'Cooking' });
  });
});

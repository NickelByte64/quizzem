import { z } from 'zod';
import { parseOrThrow } from './app-error.js';

describe('validation messages', () => {
  const schema = z.object({ games: z.array(z.object({ title: z.string().min(1, 'needs a title.') })) });

  it('lists every problem with where it is', () => {
    expect(() => parseOrThrow(schema, { games: [{ title: '' }, { title: 'ok' }, { title: '' }] })).toThrow('Game 1: needs a title.\nGame 3: needs a title.');
  });

  it('lists at most four and counts the rest', () => {
    const games = Array.from({ length: 6 }, () => ({ title: '' }));
    let message = '';
    try {
      parseOrThrow(schema, { games });
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message.split('\n')).toEqual([
      'Game 1: needs a title.',
      'Game 2: needs a title.',
      'Game 3: needs a title.',
      'Game 4: needs a title.',
      '(and 2 more)',
    ]);
  });
});

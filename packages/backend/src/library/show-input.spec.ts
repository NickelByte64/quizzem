import { ShowError } from '../show/show-error.js';
import { blankShow, normalizeShow } from './show-input.js';

const valid = {
  title: ' Night ',
  teams: [
    { id: 'red', name: 'Red', color: '#ff0000' },
    { id: 'red', name: 'Also red', color: 'nope' },
  ],
  games: [
    { id: 'g1', title: 'Quiz', type: 'buzzer', config: { questions: [{ prompt: 'Q?', answer: 'A' }] } },
    { title: 'Guess', type: 'estimate', config: { questions: [{ prompt: 'How high?', answer: '330' }] } },
  ],
};

describe('normalizeShow', () => {
  it('trims, fills defaults and makes team ids unique', () => {
    const show = normalizeShow(valid);
    expect(show.title).toBe('Night');
    expect(show.teams.map((t) => t.id)).toEqual(['red', 'team-2']);
    expect(show.teams[1].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(show.games[0]).toMatchObject({ id: 'g1', type: 'buzzer' });
    expect(show.games[1].config).toMatchObject({ questions: [{ answer: 330 }], timeLimitSec: 20 });
  });

  it('says which game is wrong', () => {
    const bad = { ...valid, games: [valid.games[0], { title: 'Pick', type: 'choice', config: { questions: [{ prompt: 'Q', options: ['a'] }] } }] };
    expect(() => normalizeShow(bad)).toThrow('Game 2 "Pick": Question 1: needs at least 2 options.');
    expect(() => normalizeShow({ ...valid, games: [{ title: 'X', type: 'poker' }] })).toThrow('unknown game type');
    expect(() => normalizeShow({ ...valid, teams: [] })).toThrow(ShowError);
    expect(() => normalizeShow({ ...valid, title: '' })).toThrow('needs a title');
  });

  it('the blank show is valid', () => {
    expect(() => normalizeShow(blankShow())).not.toThrow();
  });
});

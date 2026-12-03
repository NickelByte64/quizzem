import { ShowError, ShowService } from './show.service.js';

const config = {
  title: 'Test',
  teams: [
    { id: 'a', name: 'A', color: '#f00' },
    { id: 'b', name: 'B', color: '#00f' },
  ],
  games: [{ title: 'One' }, { title: 'Two' }],
};

describe('ShowService', () => {
  let show: ShowService;
  beforeEach(() => (show = new ShowService(config)));

  it('numbers game points 1..n', () => {
    expect(show.getState().games.map((g) => g.points)).toEqual([1, 2]);
  });

  it('only accepts buzzes while open, first one locks', () => {
    const p1 = show.join('Ann', 'a');
    const p2 = show.join('Bob', 'b');
    expect(show.buzz(p1.id)).toBe(false);
    show.openBuzzer();
    expect(show.buzz(p2.id)).toBe(true);
    expect(show.buzz(p1.id)).toBe(false);
    expect(show.getState().buzzer).toEqual({ status: 'locked', playerId: p2.id });
  });

  it('winGame gives game points and moves them when the winner changes', () => {
    show.setGame(1);
    show.winGame('a');
    show.winGame('b');
    const [a, b] = show.getState().teams;
    expect([a.score, b.score]).toEqual([0, 2]);
  });

  it('rejects bad input', () => {
    expect(() => show.join('  ', 'a')).toThrow(ShowError);
    expect(() => show.join('Ann', 'x')).toThrow(ShowError);
    expect(() => show.setGame(5)).toThrow(ShowError);
    expect(() => show.awardPoints('a', 1.5)).toThrow(ShowError);
  });

  it('notifies listeners on change', () => {
    const listener = vi.fn();
    show.onChange(listener);
    show.openBuzzer();
    expect(listener).toHaveBeenCalledOnce();
  });
});

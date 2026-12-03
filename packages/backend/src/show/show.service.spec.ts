import type { ShowDefinition } from '../db/repositories.js';
import { BUZZ_WINDOW_MS, ShowError, ShowService, initialState } from './show.service.js';

const definition: ShowDefinition = {
  id: 'show',
  title: 'Test',
  teams: [
    { id: 'a', name: 'A', color: '#f00' },
    { id: 'b', name: 'B', color: '#00f' },
  ],
  games: [
    { id: 'g1', title: 'One', type: 'buzzer' },
    { id: 'g2', title: 'Two', type: 'buzzer' },
  ],
};

describe('ShowService', () => {
  let show: ShowService;
  beforeEach(() => {
    show = new ShowService();
    show.load(initialState(definition));
  });

  it('numbers game points 1..n', () => {
    expect(show.getState().games.map((g) => g.points)).toEqual([1, 2]);
  });

  describe('buzzer', () => {
    let ann: string;
    let bob: string;
    beforeEach(() => {
      vi.useFakeTimers({ now: 10_000 });
      ann = show.join('Ann', 'a').id;
      bob = show.join('Bob', 'b').id;
    });
    afterEach(() => vi.useRealTimers());

    it('ignores buzzes while closed', () => {
      show.buzz(ann);
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      expect(show.getState().buzzer).toEqual({ status: 'closed' });
    });

    it('decides after the window, not on first arrival', () => {
      show.openBuzzer();
      vi.advanceTimersByTime(1000);
      show.buzz(bob);
      expect(show.getState().buzzer.status).toBe('open');
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      expect(show.getState().buzzer).toEqual({ status: 'locked', playerId: bob, leadMs: undefined });
    });

    it('earliest press wins even if it arrives later', () => {
      show.openBuzzer();
      vi.advanceTimersByTime(1000); // now 11_000
      show.buzz(bob, 10_990);
      vi.advanceTimersByTime(50); // Ann pressed at 10_960 but her phone was slow
      show.buzz(ann, 10_960);
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      expect(show.getState().buzzer).toEqual({ status: 'locked', playerId: ann, leadMs: 30 });
    });

    it('clamps claimed press times', () => {
      show.openBuzzer(); // opened at 10_000
      vi.advanceTimersByTime(2000); // now 12_000
      show.buzz(bob, 11_400); // 600 ms delay claimed → counts as 11_500
      show.buzz(ann, 11_520);
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      expect(show.getState().buzzer).toMatchObject({ playerId: bob, leadMs: 20 });

      show.openBuzzer(); // opened at 12_150
      show.buzz(ann, 0); // before opening → counts as 12_150
      show.buzz(bob, 99_999); // in the future → counts as arrival
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      expect(show.getState().buzzer).toMatchObject({ playerId: ann, leadMs: 0 });
    });

    it('closing during the window drops pending buzzes', () => {
      show.openBuzzer();
      show.buzz(ann);
      show.resetBuzzer();
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      expect(show.getState().buzzer).toEqual({ status: 'closed' });
    });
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

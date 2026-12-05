import { AppError, type PlayableShow, ShowService, initialState, matchStatus } from './show.service.js';

export const testShow: PlayableShow & { id: string } = {
  id: 'show',
  title: 'Test',
  teams: [
    { id: 'a', name: 'A', color: '#f00' },
    { id: 'b', name: 'B', color: '#00f' },
  ],
  games: [
    { id: 'g1', title: 'One', type: 'buzzer', config: { questions: [{ prompt: 'Q1', answer: 'A1' }] } },
    { id: 'g2', title: 'Two', type: 'physical', config: {} },
    { id: 'g3', title: 'Three', type: 'physical', config: {} },
  ],
};

describe('ShowService', () => {
  let show: ShowService;
  beforeEach(() => {
    show = new ShowService();
    show.load(initialState(testShow));
  });

  it('numbers game points 1..n', () => {
    expect(show.getState().games.map((g) => g.points)).toEqual([1, 2, 3]);
  });

  it('winGame gives game points and moves them when the winner changes', () => {
    show.setGame(1);
    show.winGame('a');
    show.winGame('b');
    const [a, b] = show.getState().teams;
    expect([a.score, b.score]).toEqual([0, 2]);
  });

  it('rejects bad input', () => {
    expect(() => show.join('  ', 'a')).toThrow(AppError);
    expect(() => show.join('Ann', 'x')).toThrow(AppError);
    expect(() => show.setGame(5)).toThrow(AppError);
    expect(() => show.awardPoints('a', 1.5)).toThrow(AppError);
    expect(() => show.command({ role: 'host' }, { command: 'timerStart' })).toThrow(AppError); // not a buzzer command
    expect(() => show.command({ role: 'screen' }, { command: 'start' })).toThrow(AppError);
    expect(() => initialState({ ...testShow, games: [] })).toThrow(AppError);
  });

  it('notifies listeners on change', () => {
    const listener = vi.fn();
    show.onChange(listener);
    show.command({ role: 'host' }, { command: 'start' });
    expect(listener).toHaveBeenCalledOnce();
  });

  it('hides the question and answer until they are shown', () => {
    const player = () => show.viewFor({ role: 'player' }).current;
    const host = () => show.viewFor({ role: 'host' }).current;
    expect(player()).toMatchObject({ type: 'buzzer', question: undefined });
    expect(host()).toMatchObject({ question: { prompt: 'Q1', answer: 'A1' } });
    show.command({ role: 'host' }, { command: 'start' });
    expect(player()).toMatchObject({ question: { prompt: 'Q1', answer: undefined } });
    show.command({ role: 'host' }, { command: 'reveal' });
    expect(player()).toMatchObject({ question: { answer: 'A1' } });
  });

  it('keeps a game’s progress when switching away and back', () => {
    show.command({ role: 'host' }, { command: 'start' });
    show.setGame(1);
    show.setGame(0);
    expect(show.getState().games[0].play.phase).toBe('asking');
  });

  describe('Schlag-den-Raab status', () => {
    it('is decided when the others cannot catch up', () => {
      show.setGame(2);
      show.winGame('a'); // a: 3, remaining 1 + 2 = 3 → b could still tie
      expect(matchStatus(show.getState())).toMatchObject({ leaderTeamId: 'a', decided: false, remainingPoints: 3 });
      show.setGame(1);
      show.winGame('a'); // a: 5, remaining 1
      expect(matchStatus(show.getState())).toMatchObject({ decided: true, finished: false });
    });

    it('match point: teams that decide the match by winning the current game', () => {
      expect(matchStatus(show.getState()).matchPointTeamIds).toEqual([]); // 0:0, 6 points left
      show.setGame(2);
      show.winGame('a'); // a: 3
      expect(matchStatus(show.getState()).matchPointTeamIds).toEqual([]); // the current game has a winner
      show.setGame(1);
      expect(matchStatus(show.getState()).matchPointTeamIds).toEqual(['a']); // a wins → 5, b can reach 1
      show.setGame(0);
      expect(matchStatus(show.getState()).matchPointTeamIds).toEqual(['a']); // a wins → 4, b can reach 2
      show.winGame('b'); // 3:1
      show.setGame(1);
      expect(matchStatus(show.getState()).matchPointTeamIds).toEqual(['a']); // a → 5 vs 1; b → 3:3 is no match point
    });

    it('in a tiebreak every team on top has match point', () => {
      for (const [game, team] of [[0, 'a'], [1, 'a'], [2, 'b']] as const) {
        show.setGame(game);
        show.winGame(team);
      }
      show.addTiebreak('g1');
      expect(matchStatus(show.getState()).matchPointTeamIds).toEqual(['a', 'b']);
    });

    it('needs a tiebreak on a tie at the end, which then decides', () => {
      show.setGame(0);
      show.winGame('a'); // 1
      show.setGame(1);
      show.winGame('a'); // 3
      show.setGame(2);
      show.winGame('b'); // 3:3
      expect(matchStatus(show.getState())).toMatchObject({ finished: true, tie: true });

      show.addTiebreak('g1');
      const tiebreak = show.getState().games[3];
      expect(tiebreak).toMatchObject({ title: 'Tiebreak: One', tiebreak: true, points: 1, type: 'buzzer' });
      expect(show.getState().currentGameIndex).toBe(3);
      show.winGame('b');
      expect(matchStatus(show.getState())).toMatchObject({ leaderTeamId: 'b', decided: true, tie: false });
      expect(() => show.addTiebreak('g1')).toThrow(AppError);
    });
  });
});

import { Logger } from '@nestjs/common';
import { migrateState } from '../games/match-state.js';
import { AppError, MAX_PLAYERS, type PlayableShow, ShowService, hideMediaNames, initialState, matchStatus } from './show.service.js';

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
      for (const [game, team] of [
        [0, 'a'],
        [1, 'a'],
        [2, 'b'],
      ] as const) {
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

describe('jokers', () => {
  // Games worth 1, 2, 3, 4; jokers up to game 3 by default.
  const physical = (n: number) => ({ id: `g${n}`, title: `G${n}`, type: 'physical' as const, config: {} });
  const jokerShow = (kind: 'double' | 'standIn', untilGame = 3): PlayableShow => ({
    ...testShow,
    games: [1, 2, 3, 4].map(physical),
    joker: { kind, untilGame },
  });
  let show: ShowService;
  const setup = (kind: 'double' | 'standIn' = 'double', untilGame?: number) => {
    show = new ShowService();
    show.load(initialState(jokerShow(kind, untilGame)));
    return show;
  };
  const scores = () => show.getState().teams.map((t) => t.score);

  it('a double joker doubles a win, not a loss; changing the winner moves the right points', () => {
    setup();
    show.setGame(1);
    show.joker('a', 'play');
    expect(show.viewFor({ role: 'screen' }).games[1].jokerTeamIds).toEqual(['a']);
    show.winGame('a');
    expect(scores()).toEqual([4, 0]);
    show.winGame('b'); // the host corrects the winner
    expect(scores()).toEqual([0, 2]);
    show.setGame(2);
    show.joker('b', 'play');
    show.winGame('a');
    expect(scores()).toEqual([3, 2]);
  });

  it('clearing a wrong winner takes the (doubled) points back and reopens the game', () => {
    setup('double', 4);
    show.setGame(3);
    show.winGame('a'); // 4
    show.setGame(1);
    show.joker('b', 'play');
    show.winGame('a'); // wrong: 6, and decided (b can reach only 4)
    expect(matchStatus(show.getState()).decided).toBe(true);
    show.clearWinner();
    expect(matchStatus(show.getState()).decided).toBe(false);
    expect(scores()).toEqual([4, 0]);
    expect(show.getState().games[1].winnerTeamId).toBeUndefined();
    expect(matchStatus(show.getState()).remainingPoints).toBe(6);
    show.winGame('b'); // the right winner, with its joker
    expect(scores()).toEqual([4, 4]);
    show.clearWinner();
    expect(scores()).toEqual([4, 0]);
    expect(() => show.clearWinner()).toThrow('no winner');
  });

  it('a stand-in joker is only shown, the points stay the same', () => {
    setup('standIn');
    show.joker('b', 'play');
    show.winGame('b');
    expect(scores()).toEqual([0, 1]);
    expect(show.viewFor({ role: 'player' }).joker).toMatchObject({ kind: 'standIn', used: { b: 'g1' } });
  });

  it('once per team, before the game starts, up to the cutoff, never in a tiebreak', () => {
    setup('double', 2);
    show.joker('a', 'play');
    show.joker('a', 'cancel'); // taken back before the game starts
    show.joker('a', 'play');
    expect(() => show.joker('a', 'play')).toThrow('used its joker');
    show.winGame('a');
    expect(() => show.joker('a', 'cancel')).toThrow('has started');
    show.setGame(1);
    show.command({ role: 'host' }, { command: 'timerStart' });
    expect(show.viewFor({ role: 'host' }).joker?.open).toBe(false);
    expect(() => show.joker('b', 'play')).toThrow('before the game starts');
    show.setGame(2);
    expect(() => show.joker('b', 'play')).toThrow('up to game 2');
    expect(() => new ShowService().joker('a', 'play')).toThrow();
  });

  it('phones ask, the host confirms or turns it down; requests are per game', () => {
    setup();
    const ann = show.join('Ann', 'a').id;
    const bob = show.join('Bob', 'b').id;
    show.requestJoker(ann);
    show.requestJoker(bob);
    expect(show.viewFor({ role: 'host' }).joker?.requests).toEqual(['a', 'b']);
    show.joker('a', 'play');
    show.joker('b', 'dismiss');
    expect(show.viewFor({ role: 'host' }).joker).toMatchObject({ requests: [], used: { a: 'g1' } });
    expect(() => show.requestJoker(ann)).toThrow('used its joker');
    show.requestJoker(bob);
    show.setGame(1);
    expect(show.viewFor({ role: 'host' }).joker?.requests).toEqual([]);
  });

  it('counts unused double jokers before calling the match decided; no jokers at match point', () => {
    setup('double', 4);
    show.setGame(3);
    show.winGame('a'); // 4
    show.setGame(1);
    show.winGame('a'); // 6; left: games 1 and 3 = 4 points
    // Without jokers b could reach 4 < 6. With its joker on game 3 it could reach 7.
    expect(matchStatus(show.getState())).toMatchObject({ decided: false, leaderTeamId: 'a' });
    // Winning game 3 gives a 9 against b's 1 + 1 (joker on game 1): match point, so no more jokers now.
    show.setGame(2);
    expect(matchStatus(show.getState()).matchPointTeamIds).toEqual(['a']);
    expect(() => show.joker('b', 'play')).toThrow('match point');
    // Game 1 too: a would have 7 against b's 0 + 3 + 3 (game 3 with its joker).
    show.setGame(0);
    expect(matchStatus(show.getState()).matchPointTeamIds).toEqual(['a']);
    show.winGame('a'); // 7
    expect(matchStatus(show.getState())).toMatchObject({ decided: true, finished: false });
  });

  it('a stand-in joker never changes "decided"', () => {
    setup('standIn', 4);
    show.setGame(3);
    show.winGame('a');
    show.setGame(1);
    show.winGame('a'); // 6 vs at most 4
    expect(matchStatus(show.getState()).decided).toBe(true);
  });

  it('migrates saved matches from version 3; older ones cannot continue', () => {
    const v3 = { ...initialState(testShow), version: 3 };
    expect(migrateState(v3)).toMatchObject({ version: 4, title: 'Test' });
    expect(migrateState({ version: 2 })).toBeUndefined();
  });
});

describe('errors in timers and listeners', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('a failing game timer is logged; the process lives and the clients still get the state', () => {
    const show = new ShowService();
    show.load(initialState(testShow));
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const listener = vi.fn();
    show.onChange(listener);
    const game = show.getState().games[0];
    // Through the same context the game modules get.
    (show as unknown as { context: (g: typeof game) => { schedule: (ms: number, fn: () => void) => void } }).context(game).schedule(100, () => {
      throw new Error('boom');
    });
    expect(() => vi.advanceTimersByTime(100)).not.toThrow();
    expect(errors).toHaveBeenCalledWith('A game timer failed', expect.stringContaining('boom'));
    expect(listener).toHaveBeenCalledOnce();
    errors.mockRestore();
  });

  it('a failing listener does not stop the next one (e.g. broadcast vs. save)', () => {
    const show = new ShowService();
    show.load(initialState(testShow));
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const save = vi.fn();
    show.onChange(() => {
      throw new Error('broadcast broke');
    });
    show.onChange(save);
    show.awardPoints('a', 1);
    expect(save).toHaveBeenCalledOnce();
    expect(errors).toHaveBeenCalledWith('A state listener failed', expect.stringContaining('broadcast broke'));
    errors.mockRestore();
  });
});

describe('media file names', () => {
  it('only the host sees them: they can give the answer away', () => {
    const media = { id: 'm1', kind: 'image' as const, name: 'eiffel-tower.jpg' };
    const show = new ShowService();
    show.load(
      initialState({
        ...testShow,
        games: [{ id: 'g1', title: 'Pics', type: 'buzzer', config: { questions: [{ prompt: 'Where?', answer: 'Paris', media }] } }],
      }),
    );
    show.command({ role: 'host' }, { command: 'start' });
    const text = (role: 'host' | 'screen' | 'player') => JSON.stringify(show.viewFor({ role }).current);
    expect(text('host')).toContain('eiffel-tower.jpg');
    expect(text('screen')).not.toContain('eiffel-tower.jpg');
    expect(text('player')).not.toContain('eiffel-tower.jpg');
    expect(text('player')).toContain('"id":"m1"');
  });

  it('strips names from media refs anywhere in a view, and nothing else', () => {
    const view = { items: [{ text: 'A', media: { id: 'x', kind: 'audio', name: 'secret.mp3' } }], team: { id: 't', name: 'Red' } };
    expect(hideMediaNames(view, { role: 'player' })).toEqual({ items: [{ text: 'A', media: { id: 'x', kind: 'audio' } }], team: { id: 't', name: 'Red' } });
    expect(hideMediaNames(view, { role: 'host' })).toBe(view);
  });
});

describe('preloading pictures on the screen', () => {
  it('lists the pictures of this game and the next, for the screen only', () => {
    const pic = (id: string) => ({ id, kind: 'image', name: `${id}.jpg` });
    const show = new ShowService();
    show.load(
      initialState({
        ...testShow,
        games: [
          {
            id: 'g1',
            title: 'One',
            type: 'buzzer',
            config: {
              questions: [
                { prompt: 'Q1', answer: 'A1', media: pic('p1') },
                { prompt: 'Q2', answer: 'A2', media: { id: 's', kind: 'audio' } },
              ],
            },
          },
          { id: 'g2', title: 'Two', type: 'buzzer', config: { questions: [{ prompt: 'Q3', answer: 'A3', media: pic('p2') }] } },
          { id: 'g3', title: 'Three', type: 'buzzer', config: { questions: [{ prompt: 'Q4', answer: 'A4', media: pic('p3') }] } },
        ],
      } as PlayableShow),
    );
    expect(show.viewFor({ role: 'screen' }).preload).toEqual(['p1', 'p2']);
    expect(show.viewFor({ role: 'player' }).preload).toBeUndefined();
    expect(show.viewFor({ role: 'host' }).preload).toBeUndefined();
  });
});

describe('limits against a flooding phone', () => {
  let show: ShowService;
  beforeEach(() => {
    show = new ShowService();
    show.load(initialState(testShow));
  });

  it('caps the number of players', () => {
    for (let i = 0; i < MAX_PLAYERS; i++) show.join(`P${i}`, 'a');
    expect(() => show.join('One more', 'b')).toThrow('full');
  });

  it('player commands that change nothing send nothing', () => {
    const ann = show.join('Ann', 'a').id;
    const listener = vi.fn();
    show.onChange(listener);
    show.command({ role: 'host' }, { command: 'start' });
    listener.mockClear();
    vi.useFakeTimers();
    // The buzz itself only goes into unsaved memory; the decision later changes the state.
    expect(show.command({ role: 'player', playerId: ann }, { command: 'buzz', data: {} })).toBe(false);
    expect(show.command({ role: 'player', playerId: ann }, { command: 'buzz', data: {} })).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    vi.runAllTimers();
    vi.useRealTimers();
    expect(listener).toHaveBeenCalledOnce();
    expect(show.command({ role: 'player', playerId: ann }, { command: 'buzz', data: {} })).toBe(false); // locked now
  });

  it('only own commands of a game exist ("toString" is none)', () => {
    const ann = show.join('Ann', 'a').id;
    expect(() => show.command({ role: 'player', playerId: ann }, { command: 'toString' })).toThrow('not part of this game');
    expect(() => show.command({ role: 'host' }, { command: 'constructor' })).toThrow('not part of this game');
  });
});

describe('player secrets', () => {
  let show: ShowService;
  beforeEach(() => {
    show = new ShowService();
    show.load(initialState(testShow));
  });

  it('only the phone with the secret is that player; no view ever contains a secret', () => {
    const ann = show.join('Ann', 'a');
    const secret = show.secretOf(ann.id)!;
    expect(secret).toMatch(/^[0-9a-f]{32}$/);
    expect(show.claimPlayer(ann.id, 'guess')).toBe(false); // a wrong secret never works
    expect(show.claimPlayer(ann.id, secret)).toBe(true); // her page sent it back: now it is required
    expect(show.claimPlayer(ann.id, undefined)).toBe(false); // the id alone (public) is not enough
    expect(show.claimPlayer(ann.id, 'guess')).toBe(false);
    expect(show.claimPlayer('nobody', secret)).toBe(false);
    for (const role of ['host', 'screen', 'player'] as const) expect(JSON.stringify(show.viewFor({ role }))).not.toContain(secret);
  });

  it('rejoining with the same name and team takes over your own offline seat (new secret), never a playing one', () => {
    const ann = show.join('Ann', 'a');
    const old = show.secretOf(ann.id);
    expect(show.join('ann', 'a').id).not.toBe(ann.id); // still online: a new player
    show.setConnected(ann.id, false);
    const back = show.join('ANN ', 'a');
    expect(back.id).toBe(ann.id);
    expect(back.connected).toBe(true);
    expect(show.secretOf(ann.id)).not.toBe(old);
    expect(show.claimPlayer(ann.id, old)).toBe(false);
    show.setConnected(ann.id, false);
    show.claimPlayer(ann.id, show.secretOf(ann.id));
    expect(show.join('Ann', 'b').id).not.toBe(ann.id); // other team: someone else
  });

  it('players of older saves get a secret on their first hello; removing a player drops it', () => {
    const state = initialState(testShow, [{ id: 'p1', name: 'Old', teamId: 'a', connected: false }]);
    delete state.playerSecrets;
    show.load(state);
    expect(show.claimPlayer('p1', undefined)).toBe(true);
    const secret = show.secretOf('p1')!;
    // A phone still on the old page never sends it: its seat keeps working (Mia's case in the B6 test).
    expect(show.claimPlayer('p1', undefined)).toBe(true);
    expect(show.claimPlayer('p1', secret)).toBe(true); // the new page sends it back
    expect(show.claimPlayer('p1', undefined)).toBe(false);
    show.removePlayer('p1');
    expect(show.secretOf('p1')).toBeUndefined();
  });

  it('a new match keeps the secrets of the players it keeps', () => {
    const ann = show.join('Ann', 'a');
    const secrets = show.getState().playerSecrets!;
    show.claimPlayer(ann.id, secrets[ann.id]);
    const next = initialState(testShow, [ann], { ...secrets, gone: 'x' }, [ann.id, 'gone']);
    expect(next.playerSecrets).toEqual({ [ann.id]: secrets[ann.id] });
    expect(next.confirmedPlayers).toEqual([ann.id]);
  });
});

describe('removing offline players', () => {
  it('removes everyone not connected, with their secrets', () => {
    const show = new ShowService();
    show.load(initialState(testShow));
    const ann = show.join('Ann', 'a');
    const bob = show.join('Bob', 'b');
    show.join('Fake1', 'a');
    show.join('Fake2', 'b');
    for (const p of show.getState().players) if (p.name.startsWith('Fake')) show.setConnected(p.id, false);
    show.setConnected(bob.id, false);
    expect(show.removeOfflinePlayers()).toBe(3);
    expect(show.getState().players.map((p) => p.name)).toEqual(['Ann']);
    expect(Object.keys(show.getState().playerSecrets ?? {})).toEqual([ann.id]);
    expect(() => show.removeOfflinePlayers()).toThrow('Everyone is connected');
  });
});

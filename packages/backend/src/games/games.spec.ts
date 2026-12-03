import type { AnswerView, ChoiceView, GameView } from '@quizzem/shared';
import type { ShowDefinition } from '../db/repositories.js';
import { ShowError, ShowService, initialState } from '../show/show.service.js';
import { BUZZ_WINDOW_MS } from './buzzer.game.js';
import { gameLeader } from './engine.js';

const teams = [
  { id: 'a', name: 'A', color: '#f00' },
  { id: 'b', name: 'B', color: '#00f' },
];

/** A match with a single game; Ann plays for team a, Bob for b. */
function setup(type: ShowDefinition['games'][number]['type'], config: unknown) {
  const show = new ShowService();
  show.load(initialState({ id: 's', title: 'T', teams, games: [{ id: 'g', title: 'G', type, config }] }));
  const ann = show.join('Ann', 'a').id;
  const bob = show.join('Bob', 'b').id;
  const host = (command: string, data: object = {}) => show.command({ role: 'host' }, { command, data });
  const player = (id: string, command: string, data: object = {}) =>
    show.command({ role: 'player', playerId: id }, { command, data });
  const view = <V extends GameView>(role: 'host' | 'player' | 'screen' = 'host', playerId?: string) =>
    show.viewFor({ role, playerId }).current as V;
  return { show, ann, bob, host, player, view, play: () => show.getState().games[0].play as never as Record<string, any> };
}

beforeEach(() => vi.useFakeTimers({ now: 10_000 }));
afterEach(() => vi.useRealTimers());

describe('win rules', () => {
  it('firstTo needs N round wins', () => {
    expect(gameLeader({ kind: 'firstTo', rounds: 2 }, ['a', 'b'], 5)).toBeUndefined();
    expect(gameLeader({ kind: 'firstTo', rounds: 2 }, ['a', 'b', 'a'], 5)).toBe('a');
  });
  it('mostAfterAll waits for the last round and needs a clear winner', () => {
    expect(gameLeader({ kind: 'mostAfterAll' }, ['a', 'a'], 3)).toBeUndefined();
    expect(gameLeader({ kind: 'mostAfterAll' }, ['a', 'a', 'b'], 3)).toBe('a');
    expect(gameLeader({ kind: 'mostAfterAll' }, ['a', null, 'b'], 3)).toBeUndefined();
  });
});

describe('buzzer quiz', () => {
  const config = { questions: [{ prompt: 'Q1', answer: 'A1' }, { prompt: 'Q2', answer: 'A2' }] };

  it('ignores buzzes before the round starts', () => {
    const { ann, player, view } = setup('buzzer', config);
    player(ann, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    expect(view()).toMatchObject({ buzzer: { status: 'closed' } });
  });

  it('decides after the window: earliest press wins even if it arrives later', () => {
    const { ann, bob, host, player, view } = setup('buzzer', config);
    host('start'); // opened at 10_000
    vi.advanceTimersByTime(1000);
    player(bob, 'buzz', { pressedAt: 10_990 });
    expect(view()).toMatchObject({ buzzer: { status: 'open' } });
    vi.advanceTimersByTime(50); // Ann pressed at 10_960 but her phone was slow
    player(ann, 'buzz', { pressedAt: 10_960 });
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    expect(view()).toMatchObject({ buzzer: { status: 'locked', playerId: ann, leadMs: 30 } });
  });

  it('clamps claimed press times to the allowed delay and the opening', () => {
    const { ann, bob, host, player, view } = setup('buzzer', config);
    host('start'); // opened at 10_000
    vi.advanceTimersByTime(2000); // now 12_000
    player(bob, 'buzz', { pressedAt: 11_400 }); // 600 ms delay claimed → counts as 11_500
    player(ann, 'buzz', { pressedAt: 0 }); // before opening; also > 500 ms → 11_500, arrived later
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    expect(view()).toMatchObject({ buzzer: { playerId: bob, leadMs: 0 } });
  });

  it('wrong answer locks the team out and reopens; correct wins the round', () => {
    const { ann, bob, host, player, view } = setup('buzzer', config);
    host('start');
    player(ann, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    host('judge', { correct: false });
    expect(view()).toMatchObject({ buzzer: { status: 'open' }, lockedTeams: ['a'] });
    player(ann, 'buzz'); // locked out
    player(bob, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    host('judge', { correct: true });
    expect(view()).toMatchObject({ phase: 'revealed', results: ['b'], buzzer: { status: 'closed' } });
  });

  it('next needs a finished round, stops after the last one', () => {
    const { host, view } = setup('buzzer', config);
    expect(() => host('next')).toThrow(ShowError);
    host('start');
    host('reveal');
    host('next');
    expect(view()).toMatchObject({ round: 1, phase: 'ready', results: [null], lockedTeams: [] });
    host('start');
    host('setResult', { teamId: 'a' });
    expect(view()).toMatchObject({ results: [null, 'a'] });
    expect(() => host('next')).toThrow(ShowError);
  });

  it('without questions rounds are unlimited and first to 3 wins', () => {
    const { host, view } = setup('buzzer', {});
    for (let i = 0; i < 3; i++) {
      host('start');
      host('setResult', { teamId: 'a' });
      if (i < 2) host('next');
    }
    expect(view()).toMatchObject({ rounds: null, gameLeaderTeamId: 'a' });
  });
});

describe('multiple choice', () => {
  const config = {
    timeLimitSec: 10,
    questions: [{ prompt: 'Q', options: ['x', 'y', 'z'], correct: 1 }],
  };

  it('earliest correct answer wins; answers hidden from players until revealed', () => {
    const { ann, bob, host, player, view } = setup('choice', config);
    host('start');
    vi.advanceTimersByTime(1000);
    player(ann, 'answer', { value: 0 }); // wrong, first
    vi.advanceTimersByTime(1000);
    player(bob, 'answer', { value: 1 }); // right
    expect(() => player(bob, 'answer', { value: 2 })).toThrow(ShowError); // one answer only

    const forAnn = view<ChoiceView>('player', ann);
    expect(forAnn).toMatchObject({ myAnswer: 0, answeredCount: 2, answers: undefined, correct: undefined, options: ['x', 'y', 'z'] });

    host('reveal');
    expect(view<ChoiceView>('player', ann)).toMatchObject({ correct: 1, results: ['b'], gameLeaderTeamId: 'b' });
    expect(view<ChoiceView>('screen').answers?.map((a: AnswerView) => a.correct)).toEqual([true, false]);
  });

  it('rejects late and invalid answers', () => {
    const { ann, bob, host, player } = setup('choice', config);
    host('start');
    expect(() => player(ann, 'answer', { value: 3 })).toThrow(ShowError);
    vi.advanceTimersByTime(10_000 + 600);
    expect(() => player(bob, 'answer', { value: 1 })).toThrow("Time's up.");
  });

  it('nobody correct → nobody wins the round', () => {
    const { ann, host, player, view } = setup('choice', config);
    host('start');
    player(ann, 'answer', { value: 2 });
    host('reveal');
    expect(view()).toMatchObject({ results: [null] });
  });

  it('rejects broken configs', () => {
    expect(() => setup('choice', { questions: [{ prompt: 'Q', options: ['only one'] }] })).toThrow(ShowError);
    expect(() => setup('choice', { questions: [] })).toThrow(ShowError);
  });
});

describe('estimate', () => {
  it('closest wins, earliest on a tie; accepts "1,5"', () => {
    const { ann, bob, host, player, view } = setup('estimate', {
      questions: [{ prompt: 'Q', answer: 10, unit: 'm' }],
    });
    host('start');
    player(ann, 'answer', { value: '12,5' });
    player(bob, 'answer', { value: 8 });
    host('reveal');
    expect(view()).toMatchObject({ results: ['b'], question: { answer: '10 m' } });
    expect(() => setup('estimate', { questions: [{ prompt: 'Q', answer: 'ten' }] })).toThrow(ShowError);
  });

  it('rejects an empty answer instead of counting it as 0', () => {
    const { ann, host, player } = setup('estimate', { questions: [{ prompt: 'Q', answer: 1 }] });
    host('start');
    expect(() => player(ann, 'answer', { value: '' })).toThrow(ShowError);
  });
});

describe('free text', () => {
  it('host judges; earliest correct wins', () => {
    const { ann, bob, host, player, view } = setup('text', { questions: [{ prompt: 'Q', answer: 'hint' }] });
    host('start');
    player(ann, 'answer', { value: ' wrong ' });
    vi.advanceTimersByTime(100);
    player(bob, 'answer', { value: 'right' });
    host('close');
    expect(() => player(ann, 'answer', { value: 'late' })).toThrow(ShowError);
    host('judge', { playerId: ann, correct: false });
    host('judge', { playerId: bob, correct: true });
    host('reveal');
    expect(view()).toMatchObject({ results: ['b'] });
    expect(view<GameView & { answers: AnswerView[] }>().answers.map((a) => a.value)).toEqual(['right', 'wrong']);
  });
});

describe('physical game', () => {
  it('stopwatch adds up running time; host sets round winners', () => {
    const { host, view } = setup('physical', { timer: 'stopwatch', rounds: 3 });
    host('timerStart');
    vi.advanceTimersByTime(1500);
    host('timerStop');
    expect(view()).toMatchObject({ timer: { mode: 'stopwatch', running: false, elapsedMs: 1500 } });
    host('setResult', { teamId: 'a' });
    host('next');
    expect(view()).toMatchObject({ round: 1, timer: { elapsedMs: 0 } });
    host('setResult', { teamId: 'a' });
    expect(view()).toMatchObject({ gameLeaderTeamId: 'a' }); // best of 3
  });
});

import type { AnswerView, BoardView, BuzzerView, ChoiceView, GameType, GameView, MapView, MatchView, OrderView } from '@quizzem/shared';
import { AppError, ShowService, initialState } from '../matches/show.service.js';
import { ANSWER_GRACE_MS, BUZZ_WINDOW_MS } from './buzzer.game.js';
import { shuffled } from './answers.game.js';
import { gameLeader } from './engine.js';

const teams = [
  { id: 'a', name: 'A', color: '#f00' },
  { id: 'b', name: 'B', color: '#00f' },
];

/** A match with a single game; Ann plays for team a, Bob for b. */
function setup(type: GameType, config: unknown) {
  const show = new ShowService();
  show.load(initialState({ title: 'T', teams, games: [{ id: 'g', title: 'G', type, config }] }));
  const ann = show.join('Ann', 'a').id;
  const bob = show.join('Bob', 'b').id;
  const host = (command: string, data: object = {}) => show.command({ role: 'host' }, { command, data });
  const player = (id: string, command: string, data: object = {}) => show.command({ role: 'player', playerId: id }, { command, data });
  const view = <V extends GameView>(role: 'host' | 'player' | 'screen' = 'host', playerId?: string) => show.viewFor({ role, playerId }).current as V;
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
  it('rounds with own points count those instead of 1 for the winner', () => {
    expect(gameLeader({ kind: 'firstTo', rounds: 3 }, [null, 'a'], 5, [{ a: 2, b: 1 }, null])).toBe('a');
    expect(gameLeader({ kind: 'firstTo', rounds: 3 }, [null, 'b'], 5, [{ a: 2, b: 2 }])).toBe('b');
  });
});

describe('buzzer quiz', () => {
  const config = {
    questions: [
      { prompt: 'Q1', answer: 'A1' },
      { prompt: 'Q2', answer: 'A2' },
    ],
  };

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

  it('closing and reopening within the window: the next buzz gets the full window', () => {
    const { ann, bob, host, player, view } = setup('buzzer', config);
    host('start');
    player(ann, 'buzz', { pressedAt: 10_000 });
    vi.advanceTimersByTime(50);
    host('closeBuzzer');
    host('openBuzzer');
    vi.advanceTimersByTime(50);
    player(bob, 'buzz', { pressedAt: 10_100 });
    vi.advanceTimersByTime(BUZZ_WINDOW_MS - 60); // the old decision would fire here
    expect(view()).toMatchObject({ buzzer: { status: 'open' } });
    vi.advanceTimersByTime(60);
    expect(view()).toMatchObject({ buzzer: { status: 'locked', playerId: bob } });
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
    expect(() => host('next')).toThrow(AppError);
    host('start');
    host('reveal');
    host('next');
    expect(view()).toMatchObject({ round: 1, phase: 'ready', results: [null], lockedTeams: [] });
    host('start');
    host('setResult', { teamId: 'a' });
    expect(view()).toMatchObject({ results: [null, 'a'] });
    expect(() => host('next')).toThrow(AppError);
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

describe('buzzer: steal rule and answer timer', () => {
  const questions = [
    { prompt: 'Q1', answer: 'A1' },
    { prompt: 'Q2', answer: 'A2' },
    { prompt: 'Q3', answer: 'A3' },
  ];

  function buzz(s: ReturnType<typeof setup>, playerId: string) {
    s.player(playerId, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
  }

  it('steal defaults to 5 seconds; a wrong answer gives the round to the other team', () => {
    const s = setup('buzzer', { questions, wrong: 'steal' });
    expect(s.view<BuzzerView>()).toMatchObject({ wrong: 'steal', answerSec: 5 });
    s.host('start');
    buzz(s, s.ann);
    expect(s.view<BuzzerView>().buzzer.deadline).toBe(Date.now() + 5000);
    s.host('judge', { correct: false });
    expect(s.view<BuzzerView>()).toMatchObject({ results: ['b'], phase: 'revealed', points: { a: 0, b: 1 }, lockedTeams: [] });
  });

  it("time's up counts as a wrong answer", () => {
    const s = setup('buzzer', { questions, wrong: 'steal', answerSec: 3 });
    s.host('start');
    buzz(s, s.bob);
    vi.advanceTimersByTime(3000);
    expect(s.view<BuzzerView>().phase).toBe('asking'); // grace for the host
    vi.advanceTimersByTime(ANSWER_GRACE_MS);
    expect(s.view<BuzzerView>().results).toEqual(['a']);
  });

  it('judging in time cancels the timer', () => {
    const s = setup('buzzer', { questions, wrong: 'steal' });
    s.host('start');
    buzz(s, s.ann);
    s.host('judge', { correct: true });
    vi.advanceTimersByTime(10_000);
    expect(s.view<BuzzerView>().results).toEqual(['a']);
  });

  it('lockout with a timer: time is up, the team is locked out and the buzzer reopens', () => {
    const s = setup('buzzer', { questions, answerSec: 2 });
    s.host('start');
    buzz(s, s.ann);
    vi.advanceTimersByTime(2000 + ANSWER_GRACE_MS);
    expect(s.view<BuzzerView>()).toMatchObject({ lockedTeams: ['a'], buzzer: { status: 'open' } });
  });

  it('steal with 3 teams: every other team gets a point', () => {
    const show = new ShowService();
    const three = [...teams, { id: 'c', name: 'C', color: '#0f0' }];
    show.load(
      initialState({
        title: 'T',
        teams: three,
        games: [{ id: 'g', title: 'G', type: 'buzzer', config: { questions, wrong: 'steal', winRule: { kind: 'firstTo', rounds: 2 } } }],
      }),
    );
    const ann = show.join('Ann', 'a').id;
    const host = (command: string, data: object = {}) => show.command({ role: 'host' }, { command, data });
    const view = () => show.viewFor({ role: 'host' }).current as BuzzerView;
    for (let round = 0; round < 2; round++) {
      if (round) host('next');
      host('start');
      show.command({ role: 'player', playerId: ann }, { command: 'buzz', data: {} });
      vi.advanceTimersByTime(BUZZ_WINDOW_MS);
      host('judge', { correct: false });
    }
    expect(view()).toMatchObject({ results: [null, null], points: { a: 0, b: 2, c: 2 } });
    expect(view().gameLeaderTeamId).toBeUndefined(); // b and c tied
    host('setResult', { teamId: 'b' }); // host override: b alone wins round 2
    expect(view()).toMatchObject({ points: { a: 0, b: 2, c: 1 }, gameLeaderTeamId: 'b' });
  });

  it('board steal: the other team gets the cell points', () => {
    const sci = { id: 'cat-science', name: 'Science', color: '#2563eb' };
    const s = setup('board', {
      categories: [sci],
      points: [10, 20, 30],
      wrong: 'steal',
      questions: [{ prompt: 'P', answer: 'A', categoryId: sci.id, level: 2 }],
    });
    s.host('pick', { category: 0, level: 2 });
    buzz(s, s.ann);
    s.host('judge', { correct: false });
    expect(s.view<BoardView>()).toMatchObject({ boardPoints: { a: 0, b: 20 }, points: { a: 0, b: 20 } });
  });
});

describe('buzzer: gradual reveal', () => {
  const image = { id: 'img', kind: 'image' as const };
  const audio = { id: 'aud', kind: 'audio' as const };
  const zoom = { prompt: 'What animal?', answer: 'Cat', media: image, reveal: { kind: 'zoom', seconds: 10 } };
  const snippets = { prompt: 'Which song?', answer: 'X', media: audio, reveal: { kind: 'snippets', steps: [1, 3, 8] } };

  function buzz(s: ReturnType<typeof setup>, playerId: string) {
    s.player(playerId, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
  }

  it('checks that the reveal fits the media', () => {
    expect(() => setup('buzzer', { questions: [{ ...zoom, media: audio }] })).toThrow('needs an image');
    expect(() => setup('buzzer', { questions: [{ ...snippets, media: image }] })).toThrow('needs an audio');
  });

  it('phones get no media ref while a reveal runs (the link would show the sharp picture); the screen does', () => {
    const s = setup('buzzer', { questions: [zoom] });
    s.host('start');
    expect(s.view<BuzzerView>('player', s.ann).question?.media).toBeUndefined();
    expect(s.view<BuzzerView>('player', s.ann).question?.reveal?.done).toBe(false);
    expect(s.view<BuzzerView>('screen').question?.media).toMatchObject({ kind: 'image' });
    s.host('revealAll');
    expect(s.view<BuzzerView>('player', s.ann).question?.media).toMatchObject({ kind: 'image' });
  });

  it('runs the picture reveal on the server clock, pauses while someone answers', () => {
    const s = setup('buzzer', { questions: [zoom, zoom] });
    s.host('start');
    expect(s.view<BuzzerView>('screen').question?.reveal).toMatchObject({ kind: 'zoom', seconds: 10, elapsedMs: 0, startedAt: Date.now(), done: false });
    vi.advanceTimersByTime(2000);
    buzz(s, s.ann); // paused 2000 ms + the buzz window in
    expect(s.view<BuzzerView>().question?.reveal).toMatchObject({ elapsedMs: 2000 + BUZZ_WINDOW_MS, startedAt: undefined });
    vi.advanceTimersByTime(5000);
    s.host('judge', { correct: false }); // reopens: runs again
    expect(s.view<BuzzerView>().question?.reveal?.startedAt).toBe(Date.now());
    s.host('revealAll');
    expect(s.view<BuzzerView>().question?.reveal).toMatchObject({ elapsedMs: 10_000, done: true });
  });

  it('early points: a correct answer is worth more the less was shown', () => {
    const s = setup('buzzer', { questions: [zoom, zoom], earlyPoints: 3, winRule: { kind: 'firstTo', rounds: 5 } });
    s.host('start');
    vi.advanceTimersByTime(2000); // 20 % shown → 3 points
    buzz(s, s.ann);
    s.host('judge', { correct: true });
    expect(s.view<BuzzerView>()).toMatchObject({ points: { a: 3, b: 0 } });
    expect(s.view<BuzzerView>().question?.reveal?.done).toBe(true);
    s.host('next');
    s.host('start');
    vi.advanceTimersByTime(7000); // 70 % → 1 point
    buzz(s, s.bob);
    s.host('judge', { correct: true });
    expect(s.view<BuzzerView>()).toMatchObject({ points: { a: 3, b: 1 } });
  });

  it('snippets: the host plays longer parts; fewer points per snippet', () => {
    const s = setup('buzzer', { questions: [snippets], earlyPoints: 3 });
    s.host('start');
    s.host('nextSnippet');
    expect(s.show.viewFor({ role: 'screen' }).playback).toMatchObject({ playing: true, stopAt: 1 });
    s.host('nextSnippet');
    expect(s.show.viewFor({ role: 'screen' }).playback).toMatchObject({ stopAt: 3 });
    buzz(s, s.ann);
    s.host('judge', { correct: true }); // after 2 snippets → 2 points
    expect(s.view<BuzzerView>().points).toEqual({ a: 2, b: 0 });
  });

  it("works on the board (the picked cell's reveal, cell points)", () => {
    const sci = { id: 'cat-science', name: 'Science', color: '#2563eb' };
    const s = setup('board', { categories: [sci], points: [10, 20, 30], questions: [{ ...zoom, categoryId: sci.id, level: 1 }] });
    s.host('pick', { category: 0, level: 1 });
    expect(s.view<BoardView>('screen').question?.reveal).toMatchObject({ kind: 'zoom', done: false });
    buzz(s, s.bob);
    s.host('judge', { correct: true });
    expect(s.view<BoardView>().boardPoints).toEqual({ a: 0, b: 10 });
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
    expect(() => player(bob, 'answer', { value: 2 })).toThrow(AppError); // one answer only

    const forAnn = view<ChoiceView>('player', ann);
    expect(forAnn).toMatchObject({ myAnswer: 0, answeredCount: 2, answers: undefined, correct: undefined, options: ['x', 'y', 'z'] });

    host('reveal');
    expect(view<ChoiceView>('player', ann)).toMatchObject({ correct: 1, results: ['b'], gameLeaderTeamId: 'b' });
    expect(view<ChoiceView>('screen').answers?.map((a: AnswerView) => a.correct)).toEqual([true, false]);
  });

  it('rejects late and invalid answers', () => {
    const { ann, bob, host, player } = setup('choice', config);
    host('start');
    expect(() => player(ann, 'answer', { value: 3 })).toThrow(AppError);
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
    expect(() => setup('choice', { questions: [{ prompt: 'Q', options: ['only one'] }] })).toThrow(AppError);
    expect(() => setup('choice', { questions: [] })).toThrow(AppError);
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
    expect(() => setup('estimate', { questions: [{ prompt: 'Q', answer: 'ten' }] })).toThrow(AppError);
  });

  it('rejects an empty answer instead of counting it as 0', () => {
    const { ann, host, player } = setup('estimate', { questions: [{ prompt: 'Q', answer: 1 }] });
    host('start');
    expect(() => player(ann, 'answer', { value: '' })).toThrow(AppError);
  });
});

describe('map guess', () => {
  const map = { id: 'm1', kind: 'image' as const };
  const config = { questions: [{ prompt: 'Where is X?', media: map, answer: { x: 0.5, y: 0.5 }, label: 'X', aspect: 2 }] };

  it('needs a map image and an answer spot', () => {
    expect(() => setup('map', { questions: [{ prompt: 'Where?', answer: { x: 0.5, y: 0.5 } }] })).toThrow('map image');
    expect(() => setup('map', { questions: [{ prompt: 'Where?', media: map }] })).toThrow('place the answer');
  });

  it('closest tap wins; y distances are scaled by the aspect ratio', () => {
    const { ann, bob, host, player, view } = setup('map', config);
    host('start');
    expect(view<MapView>('player', ann)).toMatchObject({ map, aspect: 2 });
    expect(view<MapView>('player', ann).target).toBeUndefined();
    expect(() => player(ann, 'answer', { value: [2, 0] })).toThrow('Tap a spot');
    player(ann, 'answer', { value: [0.5, 0.8] }); // 0.3 down = 15 % of the width
    player(bob, 'answer', { value: [0.7, 0.5] }); // 20 % of the width
    host('reveal');
    const v = view<MapView>('screen');
    expect(v.results).toEqual(['a']);
    expect(v.target).toEqual({ x: 0.5, y: 0.5 });
    expect(v.answers?.map((a) => a.diff)).toEqual([15, 20]);
  });
});

describe('order game', () => {
  const items = [{ text: '1969', value: '1969' }, { text: '1989' }, { text: '2001' }, { text: '2020' }];
  const config = { questions: [{ prompt: 'Oldest first', items }] };

  it('shuffles once per round; never starts sorted', () => {
    expect(shuffled(4, () => 0.999)).not.toEqual([0, 1, 2, 3]);
    const { host, view, ann, play } = setup('order', config);
    expect(() => setup('order', { questions: [{ prompt: 'P', items: items.slice(0, 2) }] })).toThrow('at least 3');
    host('start');
    const shuffle = play().shuffle as number[];
    expect([...shuffle].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    const v = view<OrderView>('player', ann);
    expect(v.items?.map((i) => i.text)).toEqual(shuffle.map((i) => items[i].text));
    expect(v.solution).toBeUndefined();
  });

  it('scores items in the right place; most wins', () => {
    const { host, player, view, ann, bob, play } = setup('order', config);
    host('start');
    const shuffle = play().shuffle as number[];
    const right = items.map((_, k) => shuffle.indexOf(k)); // shown positions in the right order
    expect(() => player(ann, 'answer', { value: [0, 0, 1, 2] })).toThrow('every item');
    player(ann, 'answer', { value: [right[1], right[0], right[2], right[3]] }); // 2 right
    player(bob, 'answer', { value: right }); // all right
    host('reveal');
    const v = view<OrderView>('screen');
    expect(v.results).toEqual(['b']);
    expect(v.solution).toEqual(right);
    expect(v.answers?.map((a) => a.score)).toEqual([4, 2]);
  });

  it('partial: every team scores its items in the right place', () => {
    const { host, player, view, ann, bob, play } = setup('order', { ...config, partial: true, winRule: { kind: 'firstTo', rounds: 5 } });
    host('start');
    const shuffle = play().shuffle as number[];
    const right = items.map((_, k) => shuffle.indexOf(k));
    player(ann, 'answer', { value: [right[1], right[0], right[2], right[3]] });
    player(bob, 'answer', { value: right });
    host('reveal');
    expect(view<OrderView>()).toMatchObject({ results: ['b'], points: { a: 2, b: 4 }, partial: true });
  });
});

describe('memory stage', () => {
  const memorize = { text: 'The red car has number 17', seconds: 5, where: 'screen' };
  const buzzer = { questions: [{ prompt: 'What number was the car?', answer: '17', memorize }] };

  it('shows the content first, hides the question, then asks on its own', () => {
    const { ann, host, player, view } = setup('buzzer', buzzer);
    host('start');
    expect(view<BuzzerView>('screen')).toMatchObject({ phase: 'memorizing', question: { prompt: '', memorize: { text: memorize.text, endsAt: 15_000 } } });
    // Phones see neither the question nor the content (it is on the screen); the host sees both.
    expect(view<BuzzerView>('player', ann).question).toEqual({ prompt: '', memorize: { where: 'screen', seconds: 5, endsAt: 15_000 } });
    expect(view<BuzzerView>('host').question).toMatchObject({ prompt: 'What number was the car?', memorize: { text: memorize.text } });
    player(ann, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    expect(view<BuzzerView>().buzzer.status).toBe('closed');
    vi.advanceTimersByTime(5000);
    const asking = view<BuzzerView>('screen');
    expect(asking).toMatchObject({ phase: 'asking', buzzer: { status: 'open' }, question: { prompt: 'What number was the car?' } });
    expect(asking.question?.memorize).toEqual({ where: 'screen', seconds: 5 });
    host('reveal');
    expect(view<BuzzerView>('player', ann).question?.memorize?.text).toBe(memorize.text);
  });

  it('phones get the content when it is shown on the phones', () => {
    const { ann, host, view } = setup('buzzer', { questions: [{ ...buzzer.questions[0], memorize: { ...memorize, where: 'phones' } }] });
    host('start');
    expect(view<BuzzerView>('player', ann).question?.memorize?.text).toBe(memorize.text);
    expect(view<BuzzerView>('screen').question?.memorize?.text).toBeUndefined();
  });

  it('the host can skip, and show it again until someone buzzes', () => {
    const { ann, host, player, view } = setup('buzzer', buzzer);
    host('start');
    host('skipMemorize');
    expect(view().phase).toBe('asking');
    vi.advanceTimersByTime(1000);
    host('showMemorize');
    expect(view<BuzzerView>()).toMatchObject({ phase: 'memorizing', buzzer: { status: 'closed' }, question: { memorize: { endsAt: 16_000 } } });
    // The first timer must not end the second showing early.
    vi.advanceTimersByTime(4500);
    expect(view().phase).toBe('memorizing');
    vi.advanceTimersByTime(500);
    expect(view().phase).toBe('asking');
    player(ann, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    expect(() => host('showMemorize')).toThrow('Only before anyone');
  });

  it('works in the answers games: options stay hidden, the time limit starts after the stage', () => {
    const { ann, host, player, view } = setup('choice', {
      timeLimitSec: 20,
      questions: [{ prompt: 'Which number?', options: ['7', '17'], correct: 1, memorize }],
    });
    host('start');
    const v = view<ChoiceView>('player', ann);
    expect(v.options).toBeUndefined();
    expect(v.deadline).toBeUndefined();
    expect(() => player(ann, 'answer', { value: 1 })).toThrow('Answers are closed');
    vi.advanceTimersByTime(5000);
    expect(view<ChoiceView>('player', ann)).toMatchObject({ phase: 'asking', options: ['7', '17'], deadline: 35_000 });
    player(ann, 'answer', { value: 1 });
    expect(() => host('showMemorize')).toThrow('Only before anyone');
  });

  it('rejects a stage without text or picture', () => {
    expect(() => setup('buzzer', { questions: [{ prompt: 'Q', answer: 'A', memorize: { seconds: 5 } }] })).toThrow('needs a text or a picture');
  });
});

describe('matching game', () => {
  const pairs = [
    { left: { text: 'Macron' }, right: { text: 'France' } },
    { left: { text: 'Scholz' }, right: { text: 'Germany' } },
    { left: { text: 'Meloni' }, right: { text: 'Italy' } },
  ];
  const config = { questions: [{ prompt: 'Who leads which country?', pairs }] };

  it('needs 3 complete pairs', () => {
    expect(() => setup('match', { questions: [{ prompt: 'P', pairs: [...pairs.slice(0, 2), { left: { text: 'X' }, right: { text: '' } }] }] })).toThrow(
      'at least 3 pairs',
    );
  });

  it('shows the left side in order, the right side shuffled; scores correct pairs', () => {
    const { host, player, view, ann, bob, play } = setup('match', config);
    host('start');
    const shuffle = play().shuffle as number[];
    const v = view<MatchView>('player', ann);
    expect(v.left?.map((i) => i.text)).toEqual(['Macron', 'Scholz', 'Meloni']);
    expect(v.right?.map((i) => i.text)).toEqual(shuffle.map((i) => pairs[i].right.text));
    expect(v.solution).toBeUndefined();
    const right = pairs.map((_, i) => shuffle.indexOf(i));
    expect(() => player(ann, 'answer', { value: [right[0], right[0], right[1]] })).toThrow('Pair every item');
    player(ann, 'answer', { value: [right[1], right[0], right[2]] }); // 1 right
    player(bob, 'answer', { value: right }); // all right
    host('reveal');
    const done = view<MatchView>('screen');
    expect(done).toMatchObject({ results: ['b'], solution: right });
    expect(done.answers?.map((a) => a.score)).toEqual([3, 1]);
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
    expect(() => player(ann, 'answer', { value: 'late' })).toThrow(AppError);
    host('judge', { playerId: ann, correct: false });
    host('judge', { playerId: bob, correct: true });
    host('reveal');
    expect(view()).toMatchObject({ results: ['b'] });
    expect(view<GameView & { answers: AnswerView[] }>().answers.map((a) => a.value)).toEqual(['right', 'wrong']);
  });
});

describe('category board', () => {
  const sci = { id: 'cat-science', name: 'Science', color: '#2563eb' };
  const nat = { id: 'cat-nature', name: 'Nature', color: '#16a34a' };
  const q = (categoryId: string, level: number) => ({ prompt: `${categoryId} ${level}?`, answer: 'yes', categoryId, level });
  const config = { categories: [sci, nat], points: [10, 20, 30], questions: [q(sci.id, 1), q(sci.id, 3), q(nat.id, 2)] };

  function buzzAndJudge(s: ReturnType<typeof setup>, playerId: string, correct: boolean) {
    s.player(playerId, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    s.host('judge', { correct });
  }

  it('cells come from the questions; harder cells are worth more', () => {
    const { view } = setup('board', config);
    const v = view<BoardView>();
    expect(v.rounds).toBe(3);
    expect(v.categories.map((c) => c.name)).toEqual(['Science', 'Nature']);
    expect(v.cells[0].map((c) => [c.points, c.empty])).toEqual([
      [10, false],
      [20, true],
      [30, false],
    ]);
    expect(v.question).toBeUndefined();
  });

  it('picking a cell plays it as a buzzer round; a correct answer earns its points', () => {
    const s = setup('board', config);
    s.host('pick', { category: 0, level: 3 });
    expect(s.view<BoardView>('player', s.bob)).toMatchObject({
      pick: { category: 0, level: 3 },
      question: { prompt: 'cat-science 3?' },
      buzzer: { status: 'open' },
    });
    expect(s.view<BoardView>('player', s.bob).question?.answer).toBeUndefined();
    expect(() => s.host('pick', { category: 1, level: 2 })).toThrow('Finish this cell');
    buzzAndJudge(s, s.ann, true);
    expect(s.view<BoardView>()).toMatchObject({ boardPoints: { a: 30, b: 0 }, phase: 'revealed' });
    expect(s.view<BoardView>().cells[0][2]).toMatchObject({ played: true, teamId: 'a' });

    expect(() => s.host('pick', { category: 0, level: 3 })).toThrow('played already');
    expect(() => s.host('pick', { category: 0, level: 2 })).toThrow('No question');

    // Picking the next cell moves on by itself; a wrong answer locks the team out.
    s.host('pick', { category: 1, level: 2 });
    expect(s.view<BoardView>()).toMatchObject({ round: 1, phase: 'asking' });
    buzzAndJudge(s, s.ann, false);
    buzzAndJudge(s, s.bob, true);
    expect(s.view<BoardView>().boardPoints).toEqual({ a: 30, b: 20 });
    expect(s.view<BoardView>().gameLeaderTeamId).toBeUndefined(); // 10 points left, lead is 10

    s.host('pick', { category: 0, level: 1 });
    s.host('reveal'); // nobody
    expect(s.view<BoardView>()).toMatchObject({ boardPoints: { a: 30, b: 20 }, gameLeaderTeamId: 'a' });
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

describe('timers after a restart or a game switch', () => {
  /** A "restart": a new service loads a copy of the saved state; old timers are gone with the old process. */
  function restart(show: ShowService) {
    const state = structuredClone(show.getState());
    show.load(initialState({ title: 'other', teams, games: [{ id: 'x', title: 'X', type: 'physical', config: {} }] })); // drops its timers
    const next = new ShowService();
    next.load(state);
    return next;
  }
  const memorize = { text: 'Remember 17', seconds: 5, where: 'screen' };

  it('the memory stage still ends on time', () => {
    const s = setup('buzzer', { questions: [{ prompt: 'Q1', answer: 'A1', memorize }] });
    s.host('start');
    vi.advanceTimersByTime(3000);
    const next = restart(s.show);
    expect(next.getState().games[0].play.phase).toBe('memorizing');
    vi.advanceTimersByTime(1999);
    expect(next.getState().games[0].play.phase).toBe('memorizing');
    vi.advanceTimersByTime(1);
    expect(next.getState().games[0].play).toMatchObject({ phase: 'asking', buzzer: { status: 'open' } });
  });

  it('a memory stage that should have ended meanwhile ends at once', () => {
    const s = setup('choice', { questions: [{ prompt: 'Q', options: ['x', 'y'], correct: 0, memorize }] });
    s.host('start');
    const state = structuredClone(s.show.getState());
    vi.advanceTimersByTime(10_000);
    const next = new ShowService();
    next.load(state);
    vi.advanceTimersByTime(0);
    expect(next.getState().games[0].play.phase).toBe('asking');
  });

  it('the answer timer of a buzzing player runs on', () => {
    const s = setup('buzzer', { answerSec: 5, questions: [{ prompt: 'Q1', answer: 'A1' }] });
    s.host('start');
    s.player(s.ann, 'buzz');
    vi.advanceTimersByTime(BUZZ_WINDOW_MS);
    vi.advanceTimersByTime(2000);
    const next = restart(s.show);
    vi.advanceTimersByTime(3000 + ANSWER_GRACE_MS);
    // Time's up counts as wrong: Ann's team is locked out, the buzzer reopens.
    expect(next.getState().games[0].play).toMatchObject({ buzzer: { status: 'open' }, lockedTeams: ['a'] });
  });

  it('switching to another game and back keeps the memory stage running', () => {
    const show = new ShowService();
    show.load(
      initialState({
        title: 'T',
        teams,
        games: [
          { id: 'g1', title: 'G1', type: 'buzzer', config: { questions: [{ prompt: 'Q1', answer: 'A1', memorize }] } },
          { id: 'g2', title: 'G2', type: 'physical', config: {} },
        ],
      }),
    );
    show.command({ role: 'host' }, { command: 'start' });
    show.setGame(1);
    vi.advanceTimersByTime(2000);
    show.setGame(0);
    vi.advanceTimersByTime(3000);
    expect(show.getState().games[0].play.phase).toBe('asking');
  });
});

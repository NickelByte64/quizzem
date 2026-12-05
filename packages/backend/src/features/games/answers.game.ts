import type {
  AnswerValue,
  AnswerView,
  ChoiceConfig,
  EstimateConfig,
  GameView,
  MapConfig,
  MatchConfig,
  OrderConfig,
  QuestionBase,
  TextConfig,
  WinRule,
} from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { type Raw, obj, questions as readQuestions, text, timeLimit, winRule } from './config.js';
import { type GameContext, type GameModule, type Viewer, pressTime, roundsView, setRoundResult } from './engine.js';
import { type MemorizePlay, beginRound, hidesQuestion, memorizeView, resumeMemorize, showMemorize, skipMemorize } from './memorize.js';

/** Answers arriving this late after the deadline still count (network delay). */
const DEADLINE_GRACE_MS = 500;

interface Answer {
  value: AnswerValue;
  /** Press time on the server clock. */
  at: number;
  /** Free text: set by the host. */
  correct?: boolean;
}

interface AnswersPlay extends MemorizePlay {
  openedAt: number;
  deadline?: number;
  answers: Record<string, Answer>;
  /** Shuffled item order for this round (shown position → item index), the same for everyone. Order and matching games. */
  shuffle?: number[];
}

interface AnswersConfig {
  questions: QuestionBase[];
  timeLimitSec: number;
  winRule: WinRule;
  /** Every team scores its best answer's `score` as points (order, matching). */
  partial?: boolean;
}

/** What differs between multiple choice, estimate, free text and map guess. */
interface Kind<C extends AnswersConfig> {
  type: 'choice' | 'estimate' | 'text' | 'map' | 'order' | 'match';
  /** Closest answer wins (estimate, map) instead of the earliest correct one. */
  closest?: boolean;
  /** Items to shuffle each round (order, matching); the shuffle is in `play.shuffle`. */
  shuffleSize?(q: C['questions'][number]): number;
  /** Extra config fields (e.g. `partial`). */
  config?(c: Raw): Partial<C>;
  /** Validates a player's answer. */
  value(raw: unknown, q: C['questions'][number], play: AnswersPlay): AnswerValue;
  /** Correct / distance / score, for ranking and display. */
  judge(a: Answer, q: C['questions'][number], play: AnswersPlay): { correct?: boolean; diff?: number; score?: number };
  /** Best first. */
  compare: (a: Ranked, b: Ranked) => number;
  answerText(q: C['questions'][number], play: AnswersPlay): string | undefined;
  extraView(q: C['questions'][number] | undefined, showAnswer: boolean, play: AnswersPlay, config: C): Partial<GameView>;
}

type Ranked = Answer & { playerId: string; correct?: boolean; diff?: number; score?: number };

const byTime = (a: Ranked, b: Ranked) => a.at - b.at;
const correctFirst = (a: Ranked, b: Ranked) => Number(!!b.correct) - Number(!!a.correct) || byTime(a, b);

function answersGame<C extends AnswersConfig>(kind: Kind<C>): GameModule<C, AnswersPlay> {
  type Ctx = GameContext<C, AnswersPlay>;
  const rounds = (c: C) => c.questions.length;
  const current = (ctx: Ctx) => ctx.config.questions[ctx.play.round];

  /** Shows the question and opens answers (after the memory stage, if any). */
  function ask(ctx: Ctx): void {
    ctx.play.phase = 'asking';
    ctx.play.answers = {};
    ctx.play.openedAt = ctx.now();
    ctx.play.deadline = ctx.config.timeLimitSec ? ctx.now() + ctx.config.timeLimitSec * 1000 : undefined;
    const size = kind.shuffleSize?.(current(ctx));
    ctx.play.shuffle = size ? shuffled(size) : undefined;
  }

  function ranked(ctx: Ctx): Ranked[] {
    const q = current(ctx);
    return Object.entries(ctx.play.answers)
      .map(([playerId, a]) => ({ playerId, ...a, ...kind.judge(a, q, ctx.play) }))
      .sort(kind.compare);
  }

  return {
    normalizeConfig(raw) {
      const c = obj(raw);
      const questions = readQuestions(kind.type, c.questions) as C['questions'];
      if (questions.length === 0) throw new AppError('Add at least one question.');
      const extra: Partial<C> = kind.config?.(c) ?? {};
      // Partial scoring: a round gives up to one point per item.
      const maxPoints = extra.partial ? questions.reduce((n, q) => n + (kind.shuffleSize?.(q) ?? 1), 0) : undefined;
      return { questions, timeLimitSec: timeLimit(c.timeLimitSec, 20), ...extra, winRule: winRule(c.winRule, questions.length, maxPoints) } as C;
    },
    rounds,
    initialPlay: () => ({ round: 0, phase: 'ready', results: [], openedAt: 0, answers: {} }),
    resetRound(play) {
      play.answers = {};
      play.deadline = undefined;
      play.shuffle = undefined;
    },
    // The answer deadline needs no timer (checked when answers arrive), only the memory stage does.
    resume: (ctx) => resumeMemorize(ctx, () => ask(ctx)),
    host: {
      start(ctx) {
        if (ctx.play.phase !== 'ready') throw new AppError('Round already started.');
        beginRound(ctx, current(ctx), () => ask(ctx));
      },
      skipMemorize: (ctx) => skipMemorize(ctx, () => ask(ctx)),
      showMemorize(ctx) {
        const reset = () => {
          ctx.play.deadline = undefined;
          ctx.play.answers = {};
        };
        showMemorize(ctx, current(ctx), Object.keys(ctx.play.answers).length === 0, reset, () => ask(ctx));
      },
      close(ctx) {
        if (ctx.play.phase !== 'asking') throw new AppError('Answers are not open.');
        ctx.play.phase = 'judging';
        ctx.play.deadline = Math.min(ctx.play.deadline ?? Infinity, ctx.now());
      },
      judge(ctx, data) {
        if (kind.type !== 'text') throw new AppError('Only free text answers are judged by hand.');
        const answer = data?.playerId ? ctx.play.answers[data.playerId] : undefined;
        if (!answer) throw new AppError('No such answer.');
        answer.correct = !!data?.correct;
      },
      reveal(ctx) {
        if (ctx.play.phase === 'ready') throw new AppError('Start the round first.');
        const all = ranked(ctx);
        if (ctx.config.partial) return setPartialResult(ctx, all);
        const [best] = all;
        const won = best && (kind.closest || best.correct);
        setRoundResult(ctx.play, won ? (ctx.teamOf(best.playerId) ?? null) : null);
      },
    },
    player: {
      answer(ctx, playerId, data) {
        const now = ctx.now();
        const { play } = ctx;
        if (play.phase !== 'asking') throw new AppError('Answers are closed.');
        if (play.deadline && now > play.deadline + DEADLINE_GRACE_MS) throw new AppError("Time's up.");
        if (play.answers[playerId]) throw new AppError('You already answered.');
        const value = kind.value(data?.value, current(ctx), play);
        play.answers[playerId] = { value, at: pressTime(data?.pressedAt, now, play.openedAt) };
      },
    },
    view(ctx, viewer: Viewer) {
      const { play, config } = ctx;
      const q = current(ctx);
      const host = viewer.role === 'host';
      const revealed = play.phase === 'revealed';
      const shown = host || play.phase !== 'ready';
      const hidden = hidesQuestion(play, viewer);
      const memorize = memorizeView(q, play, viewer);
      const mine = viewer.playerId ? play.answers[viewer.playerId] : undefined;
      const answers: AnswerView[] | undefined =
        host || revealed
          ? ranked(ctx).map((a) => ({ playerId: a.playerId, value: a.value, correct: a.correct, diff: a.diff, score: a.score }))
          : undefined;
      return {
        type: kind.type,
        ...roundsView(ctx, rounds(config)),
        question:
          q && shown
            ? hidden
              ? { prompt: '', memorize }
              : { prompt: q.prompt, media: q.media, answer: host || revealed ? kind.answerText(q, play) : undefined, ...(memorize ? { memorize } : {}) }
            : undefined,
        deadline: play.deadline,
        answeredCount: Object.keys(play.answers).length,
        myAnswer: mine?.value,
        answers,
        ...(shown && !hidden ? kind.extraView(q, host || revealed, play, config) : {}),
      } as GameView;
    },
  };
}

/** A random order of 0..n-1 that is not the identity (so the items never start sorted). */
export function shuffled(n: number, random = Math.random): number[] {
  const list = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  if (n > 1 && list.every((v, i) => v === i)) list.push(list.shift()!);
  return list;
}

/** Partial scoring: every team gets its best answer's score as points; the team with the most wins the round. */
function setPartialResult(ctx: GameContext<AnswersConfig, AnswersPlay>, all: Ranked[]): void {
  const points: Record<string, number> = {};
  for (const a of all) {
    const team = ctx.teamOf(a.playerId);
    if (team) points[team] = Math.max(points[team] ?? 0, a.score ?? 0);
  }
  const [top, second] = Object.entries(points).sort((a, b) => b[1] - a[1]);
  const winner = top && top[1] > 0 && (!second || second[1] < top[1]) ? top[0] : null;
  setRoundResult(ctx.play, winner, points);
}

type ChoiceQ = ChoiceConfig['questions'][number];
type EstimateQ = EstimateConfig['questions'][number];
type TextQ = TextConfig['questions'][number];
type MapQ = MapConfig['questions'][number];
type OrderQ = OrderConfig['questions'][number];
type MatchQ = MatchConfig['questions'][number];

/** Everyone picks an option in time; the earliest correct answer wins the round for its team. */
export const choiceGame = answersGame<ChoiceConfig>({
  type: 'choice',
  value(raw, q: ChoiceQ) {
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw >= q.options.length) {
      throw new AppError('Pick one of the options.');
    }
    return raw;
  },
  judge: (a, q: ChoiceQ) => ({ correct: a.value === q.correct }),
  compare: correctFirst,
  answerText: (q: ChoiceQ) => q.options[q.correct],
  extraView: (q: ChoiceQ | undefined, showAnswer) => ({ options: q?.options, correct: showAnswer ? q?.correct : undefined }),
});

/** Everyone types a number; closest wins (earliest on a tie). */
export const estimateGame = answersGame<EstimateConfig>({
  type: 'estimate',
  closest: true,
  value(raw) {
    const s = typeof raw === 'string' ? raw.trim().replace(',', '.') : '';
    const n = typeof raw === 'number' ? raw : s ? Number(s) : NaN;
    if (!Number.isFinite(n)) throw new AppError('Enter a number.');
    return n;
  },
  judge: (a, q: EstimateQ) => ({ diff: Math.abs((a.value as number) - q.answer) }),
  compare: (a, b) => (a.diff ?? 0) - (b.diff ?? 0) || byTime(a, b),
  answerText: (q: EstimateQ) => `${q.answer}${q.unit ? ` ${q.unit}` : ''}`,
  extraView: (q: EstimateQ | undefined) => ({ unit: q?.unit }),
});

/** Everyone types an answer; the host marks them; the earliest correct one wins. */
export const textGame = answersGame<TextConfig>({
  type: 'text',
  value(raw) {
    const s = text(raw, 200);
    if (!s) throw new AppError('Type an answer.');
    return s;
  },
  judge: (a) => ({ correct: a.correct }),
  compare: correctFirst,
  answerText: (q: TextQ) => q.answer,
  extraView: () => ({}),
});

/** Distance between two spots in % of the map width (y is scaled by the image's aspect ratio). */
export function mapDistance(a: { x: number; y: number }, b: { x: number; y: number }, aspect: number): number {
  return Math.round(Math.hypot(a.x - b.x, (a.y - b.y) / aspect) * 1000) / 10;
}

/** Everyone taps a spot on the map; closest wins (earliest on a tie). */
export const mapGame = answersGame<MapConfig>({
  type: 'map',
  closest: true,
  value(raw) {
    const [x, y] = Array.isArray(raw) ? raw : [];
    const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
    if (!ok(x) || !ok(y)) throw new AppError('Tap a spot on the map.');
    return [x, y];
  },
  judge: (a, q: MapQ) => {
    const [x, y] = a.value as number[];
    return { diff: mapDistance({ x, y }, q.answer, q.aspect) };
  },
  compare: (a, b) => (a.diff ?? 0) - (b.diff ?? 0) || byTime(a, b),
  answerText: (q: MapQ) => q.label ?? 'See the map',
  extraView: (q: MapQ | undefined, showAnswer) => ({
    map: q?.media,
    aspect: q?.aspect ?? 1,
    ...(showAnswer && q ? { target: q.answer, ...(q.label ? { label: q.label } : {}) } : {}),
  }),
});

/** A permutation of 0..n-1 sent by a player, or an error. */
function permutation(raw: unknown, n: number, message = 'Put every item in order.'): number[] {
  const list = Array.isArray(raw) ? raw : [];
  const ok = list.length === n && list.every((v) => Number.isInteger(v) && v >= 0 && v < n) && new Set(list).size === n;
  if (!ok) throw new AppError(message);
  return list as number[];
}

/** Everyone puts the items in order; most items in the right place wins (or every team scores them, `partial`). */
export const orderGame = answersGame<OrderConfig>({
  type: 'order',
  closest: true,
  shuffleSize: (q: OrderQ) => q.items.length,
  config: (c) => ({ partial: c.partial === true }),
  value: (raw, q: OrderQ) => permutation(raw, q.items.length),
  judge(a, q: OrderQ, play) {
    const shuffle = play.shuffle ?? q.items.map((_, i) => i);
    // a.value: shown positions in the chosen order; shuffle maps them to item indices; item k belongs at place k.
    const score = (a.value as number[]).filter((shown, place) => shuffle[shown] === place).length;
    return { score, diff: q.items.length - score, correct: score === q.items.length };
  },
  compare: (a, b) => (a.diff ?? 0) - (b.diff ?? 0) || byTime(a, b),
  // The right order is shown as a list (`solution`), not as an answer line.
  answerText: () => undefined,
  extraView(q: OrderQ | undefined, showAnswer, play, config) {
    if (!q) return { partial: config.partial };
    const shuffle = play.shuffle ?? q.items.map((_, i) => i);
    return {
      partial: config.partial,
      items: shuffle.map((i) => ({ text: q.items[i].text, ...(q.items[i].media ? { media: q.items[i].media } : {}) })),
      ...(showAnswer ? { solution: q.items.map((_, k) => shuffle.indexOf(k)), values: shuffle.map((i) => q.items[i].value) } : {}),
    };
  },
});

/** Everyone pairs the left items with the shuffled right items; most correct pairs wins (or every team scores them, `partial`). */
export const matchGame = answersGame<MatchConfig>({
  type: 'match',
  closest: true,
  shuffleSize: (q: MatchQ) => q.pairs.length,
  config: (c) => ({ partial: c.partial === true }),
  value: (raw, q: MatchQ) => permutation(raw, q.pairs.length, 'Pair every item.'),
  judge(a, q: MatchQ, play) {
    const shuffle = play.shuffle ?? q.pairs.map((_, i) => i);
    // a.value[i]: the shown right item picked for left item i; shuffle maps it to its pair.
    const score = (a.value as number[]).filter((shown, i) => shuffle[shown] === i).length;
    return { score, diff: q.pairs.length - score, correct: score === q.pairs.length };
  },
  compare: (a, b) => (a.diff ?? 0) - (b.diff ?? 0) || byTime(a, b),
  answerText: () => undefined,
  extraView(q: MatchQ | undefined, showAnswer, play, config) {
    if (!q) return { partial: config.partial };
    const shuffle = play.shuffle ?? q.pairs.map((_, i) => i);
    return {
      partial: config.partial,
      left: q.pairs.map((p) => p.left),
      right: shuffle.map((i) => q.pairs[i].right),
      ...(showAnswer ? { solution: q.pairs.map((_, i) => shuffle.indexOf(i)) } : {}),
    };
  },
});

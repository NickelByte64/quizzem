import type {
  AnswerValue,
  AnswerView,
  ChoiceConfig,
  EstimateConfig,
  GameView,
  MapConfig,
  QuestionBase,
  TextConfig,
  WinRule,
} from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { obj, questions as readQuestions, text, timeLimit, winRule } from './config.js';
import { type GameContext, type GameModule, type Viewer, pressTime, roundsView, setRoundResult } from './engine.js';
import type { RoundsPlay } from './match-state.js';

/** Answers arriving this late after the deadline still count (network delay). */
const DEADLINE_GRACE_MS = 500;

interface Answer {
  value: AnswerValue;
  /** Press time on the server clock. */
  at: number;
  /** Free text: set by the host. */
  correct?: boolean;
}

interface AnswersPlay extends RoundsPlay {
  openedAt: number;
  deadline?: number;
  answers: Record<string, Answer>;
}

interface AnswersConfig {
  questions: QuestionBase[];
  timeLimitSec: number;
  winRule: WinRule;
}

/** What differs between multiple choice, estimate, free text and map guess. */
interface Kind<C extends AnswersConfig> {
  type: 'choice' | 'estimate' | 'text' | 'map';
  /** Closest answer wins (estimate, map) instead of the earliest correct one. */
  closest?: boolean;
  /** Validates a player's answer. */
  value(raw: unknown, q: C['questions'][number]): AnswerValue;
  /** Correct / distance, for ranking and display. */
  judge(a: Answer, q: C['questions'][number]): { correct?: boolean; diff?: number };
  /** Best first. */
  compare: (a: Ranked, b: Ranked) => number;
  answerText(q: C['questions'][number]): string | undefined;
  extraView(q: C['questions'][number] | undefined, showAnswer: boolean): Partial<GameView>;
}

type Ranked = Answer & { playerId: string; correct?: boolean; diff?: number };

const byTime = (a: Ranked, b: Ranked) => a.at - b.at;
const correctFirst = (a: Ranked, b: Ranked) => Number(!!b.correct) - Number(!!a.correct) || byTime(a, b);

function answersGame<C extends AnswersConfig>(kind: Kind<C>): GameModule<C, AnswersPlay> {
  type Ctx = GameContext<C, AnswersPlay>;
  const rounds = (c: C) => c.questions.length;
  const current = (ctx: Ctx) => ctx.config.questions[ctx.play.round];

  function ranked(ctx: Ctx): Ranked[] {
    const q = current(ctx);
    return Object.entries(ctx.play.answers)
      .map(([playerId, a]) => ({ playerId, ...a, ...kind.judge(a, q) }))
      .sort(kind.compare);
  }

  return {
    normalizeConfig(raw) {
      const c = obj(raw);
      const questions = readQuestions(kind.type, c.questions) as C['questions'];
      if (questions.length === 0) throw new AppError('Add at least one question.');
      return { questions, timeLimitSec: timeLimit(c.timeLimitSec, 20), winRule: winRule(c.winRule, questions.length) } as C;
    },
    rounds,
    initialPlay: () => ({ round: 0, phase: 'ready', results: [], openedAt: 0, answers: {} }),
    resetRound(play) {
      play.answers = {};
      play.deadline = undefined;
    },
    host: {
      start(ctx) {
        if (ctx.play.phase !== 'ready') throw new AppError('Round already started.');
        ctx.play.phase = 'asking';
        ctx.play.answers = {};
        ctx.play.openedAt = ctx.now();
        ctx.play.deadline = ctx.config.timeLimitSec ? ctx.now() + ctx.config.timeLimitSec * 1000 : undefined;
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
        const [best] = ranked(ctx);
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
        const value = kind.value(data?.value, current(ctx));
        play.answers[playerId] = { value, at: pressTime(data?.pressedAt, now, play.openedAt) };
      },
    },
    view(ctx, viewer: Viewer) {
      const { play, config } = ctx;
      const q = current(ctx);
      const host = viewer.role === 'host';
      const revealed = play.phase === 'revealed';
      const shown = host || play.phase !== 'ready';
      const mine = viewer.playerId ? play.answers[viewer.playerId] : undefined;
      const answers: AnswerView[] | undefined =
        host || revealed
          ? ranked(ctx).map((a) => ({ playerId: a.playerId, value: a.value, correct: a.correct, diff: a.diff }))
          : undefined;
      return {
        type: kind.type,
        ...roundsView(ctx, rounds(config)),
        question:
          q && shown
            ? { prompt: q.prompt, media: q.media, answer: host || revealed ? kind.answerText(q) : undefined }
            : undefined,
        deadline: play.deadline,
        answeredCount: Object.keys(play.answers).length,
        myAnswer: mine?.value,
        answers,
        ...(shown ? kind.extraView(q, host || revealed) : {}),
      } as GameView;
    },
  };
}

type ChoiceQ = ChoiceConfig['questions'][number];
type EstimateQ = EstimateConfig['questions'][number];
type TextQ = TextConfig['questions'][number];
type MapQ = MapConfig['questions'][number];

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

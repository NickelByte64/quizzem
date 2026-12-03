import type {
  AnswerView,
  ChoiceConfig,
  EstimateConfig,
  GameView,
  QuestionBase,
  TextConfig,
  WinRule,
} from '@quizzem/shared';
import { ShowError } from '../show/show-error.js';
import { list, obj, optionalText, questionBase, text, timeLimit, winRule, int } from './config.js';
import { type GameContext, type GameModule, type Viewer, pressTime, roundsView, setRoundResult } from './engine.js';
import type { RoundsPlay } from './match-state.js';

/** Answers arriving this late after the deadline still count (network delay). */
const DEADLINE_GRACE_MS = 500;

interface Answer {
  value: string | number;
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

/** What differs between multiple choice, estimate and free text. */
interface Kind<C extends AnswersConfig> {
  type: 'choice' | 'estimate' | 'text';
  question(raw: Record<string, unknown>, where: string): C['questions'][number];
  /** Validates a player's answer. */
  value(raw: unknown, q: C['questions'][number]): string | number;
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
      const questions = list(c.questions).map((q, i) => kind.question(obj(q), `Question ${i + 1}`));
      if (questions.length === 0) throw new ShowError('Add at least one question.');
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
        if (ctx.play.phase !== 'ready') throw new ShowError('Round already started.');
        ctx.play.phase = 'asking';
        ctx.play.answers = {};
        ctx.play.openedAt = ctx.now();
        ctx.play.deadline = ctx.config.timeLimitSec ? ctx.now() + ctx.config.timeLimitSec * 1000 : undefined;
      },
      close(ctx) {
        if (ctx.play.phase !== 'asking') throw new ShowError('Answers are not open.');
        ctx.play.phase = 'judging';
        ctx.play.deadline = Math.min(ctx.play.deadline ?? Infinity, ctx.now());
      },
      judge(ctx, data) {
        if (kind.type !== 'text') throw new ShowError('Only free text answers are judged by hand.');
        const answer = data?.playerId ? ctx.play.answers[data.playerId] : undefined;
        if (!answer) throw new ShowError('No such answer.');
        answer.correct = !!data?.correct;
      },
      reveal(ctx) {
        if (ctx.play.phase === 'ready') throw new ShowError('Start the round first.');
        const [best] = ranked(ctx);
        const won = best && (kind.type === 'estimate' || best.correct);
        setRoundResult(ctx.play, won ? (ctx.teamOf(best.playerId) ?? null) : null);
      },
    },
    player: {
      answer(ctx, playerId, data) {
        const now = ctx.now();
        const { play } = ctx;
        if (play.phase !== 'asking') throw new ShowError('Answers are closed.');
        if (play.deadline && now > play.deadline + DEADLINE_GRACE_MS) throw new ShowError("Time's up.");
        if (play.answers[playerId]) throw new ShowError('You already answered.');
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
            ? { prompt: q.prompt, mediaId: q.mediaId, answer: host || revealed ? kind.answerText(q) : undefined }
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

/** Everyone picks an option in time; the earliest correct answer wins the round for its team. */
export const choiceGame = answersGame<ChoiceConfig>({
  type: 'choice',
  question(r, where) {
    const options = list(r.options).map((o) => text(o, 200)).filter(Boolean);
    if (options.length < 2) throw new ShowError(`${where}: needs at least 2 options.`);
    const correct = int(r.correct, 0, 0, options.length - 1);
    return { ...questionBase(r, where), options, correct };
  },
  value(raw, q: ChoiceQ) {
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw >= q.options.length) {
      throw new ShowError('Pick one of the options.');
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
  question(r, where) {
    // Not Number(null) = 0: an empty field must not become the answer 0.
    const answer = typeof r.answer === 'number' ? r.answer : typeof r.answer === 'string' && r.answer.trim() ? Number(r.answer) : NaN;
    if (!Number.isFinite(answer)) throw new ShowError(`${where}: the answer must be a number.`);
    return { ...questionBase(r, where), answer, unit: optionalText(r.unit, 20) };
  },
  value(raw) {
    const s = typeof raw === 'string' ? raw.trim().replace(',', '.') : '';
    const n = typeof raw === 'number' ? raw : s ? Number(s) : NaN;
    if (!Number.isFinite(n)) throw new ShowError('Enter a number.');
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
  question: (r, where) => ({ ...questionBase(r, where), answer: optionalText(r.answer) }),
  value(raw) {
    const s = text(raw, 200);
    if (!s) throw new ShowError('Type an answer.');
    return s;
  },
  judge: (a) => ({ correct: a.correct }),
  compare: correctFirst,
  answerText: (q: TextQ) => q.answer,
  extraView: () => ({}),
});

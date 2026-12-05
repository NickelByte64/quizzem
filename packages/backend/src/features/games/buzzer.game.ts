import type { Buzzer, BuzzerConfig, BuzzerRules, BuzzerView } from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { type Raw, int, obj, questions as readQuestions, winRule } from './config.js';
import { type GameContext, type GameModule, pressTime, roundsView, setRoundResult } from './engine.js';
import type { RoundsPlay } from './match-state.js';

/** After the first buzz arrives, wait this long for presses that were earlier but on a slower network. */
export const BUZZ_WINDOW_MS = 150;

/** An answer timer gets this much extra before it counts as wrong (the host may already be judging). */
export const ANSWER_GRACE_MS = 300;

/** Answer timer and wrong-answer rule from untrusted config (buzzer quiz and board). Steal defaults to 5 seconds. */
export function buzzerRules(c: Raw): BuzzerRules {
  const wrong = c.wrong === 'steal' ? 'steal' : 'lockout';
  return { answerSec: int(c.answerSec, wrong === 'steal' ? 5 : 0, 0, 60), wrong };
}

export interface BuzzerPlay extends RoundsPlay {
  buzzer: Buzzer;
  lockedTeams: string[];
  openedAt: number;
}

type Ctx = GameContext<BuzzerConfig, BuzzerPlay>;

/** playerId → press time of buzzes in the current decision window (not saved). */
function pending(ctx: Ctx): Map<string, number> {
  return (ctx.scratch.pending ??= new Map<string, number>()) as Map<string, number>;
}

function open(ctx: Ctx): void {
  pending(ctx).clear();
  ctx.scratch.answerToken = undefined;
  ctx.scratch.deciding = false;
  ctx.play.buzzer = { status: 'open' };
  ctx.play.openedAt = ctx.now();
}

function decide(ctx: Ctx): void {
  ctx.scratch.deciding = false;
  // Ties keep arrival order (Map insertion order + stable sort).
  const [first, second] = [...pending(ctx)].sort((a, b) => a[1] - b[1]);
  pending(ctx).clear();
  if (!first || ctx.play.buzzer.status !== 'open') return;
  const ms = ctx.config.answerSec * 1000;
  ctx.play.buzzer = {
    status: 'locked',
    playerId: first[0],
    leadMs: second ? second[1] - first[1] : undefined,
    ...(ms ? { deadline: ctx.now() + ms } : {}),
  };
  if (!ms) return;
  const token = ((ctx.scratch.answerToken as number | undefined) ?? 0) + 1;
  ctx.scratch.answerToken = token;
  ctx.schedule(ms + ANSWER_GRACE_MS, () => {
    // Still waiting for the same answer: time's up counts as wrong.
    if (ctx.scratch.answerToken === token && ctx.play.buzzer.status === 'locked' && ctx.play.phase === 'asking') wrongAnswer(ctx);
  });
}

/** Wrong answer (or time's up) of the buzzing player. Lockout: that team is out, the buzzer reopens. Steal: the others score. */
function wrongAnswer(ctx: Ctx): void {
  const playerId = ctx.play.buzzer.playerId;
  const teamId = playerId ? ctx.teamOf(playerId) : undefined;
  ctx.scratch.answerToken = undefined;
  if (ctx.config.wrong === 'steal') {
    const others = ctx.match.teams.filter((t) => t.id !== teamId).map((t) => t.id);
    ctx.play.buzzer = { status: 'closed', playerId };
    if (others.length === 1) setRoundResult(ctx.play, others[0]);
    else setRoundResult(ctx.play, null, Object.fromEntries(others.map((id) => [id, 1])));
    return;
  }
  if (teamId) ctx.play.lockedTeams.push(teamId);
  const anyoneLeft = ctx.match.teams.some((t) => !ctx.play.lockedTeams.includes(t.id));
  if (anyoneLeft) open(ctx);
  else ctx.play.buzzer = { status: 'closed' };
}

const rounds = (c: BuzzerConfig) => c.questions.length || null;

/**
 * Buzzer quiz: host shows a question, the fastest press answers, host judges.
 * Wrong answer: that team is locked out and the buzzer reopens for the others,
 * or with `wrong: 'steal'` the other team(s) get the point. Optional answer timer.
 */
export const buzzerGame: GameModule<BuzzerConfig, BuzzerPlay> = {
  normalizeConfig(raw) {
    const c = obj(raw);
    const questions = readQuestions('buzzer', c.questions);
    return { questions, ...buzzerRules(c), winRule: winRule(c.winRule, questions.length || null) };
  },
  rounds,
  initialPlay: () => ({ round: 0, phase: 'ready', results: [], buzzer: { status: 'closed' }, lockedTeams: [], openedAt: 0 }),
  resetRound(play) {
    play.buzzer = { status: 'closed' };
    play.lockedTeams = [];
  },
  host: {
    start(ctx) {
      if (ctx.play.phase !== 'ready') throw new AppError('Round already started.');
      ctx.play.phase = 'asking';
      ctx.play.lockedTeams = [];
      open(ctx);
    },
    openBuzzer(ctx) {
      if (ctx.play.phase !== 'asking') throw new AppError('Start the round first.');
      open(ctx);
    },
    closeBuzzer(ctx) {
      pending(ctx).clear();
      ctx.scratch.answerToken = undefined;
      ctx.play.buzzer = { status: 'closed' };
    },
    judge(ctx, data) {
      const { buzzer } = ctx.play;
      if (buzzer.status !== 'locked' || !buzzer.playerId) throw new AppError('Nobody has buzzed.');
      if (!data?.correct) return wrongAnswer(ctx);
      ctx.scratch.answerToken = undefined;
      ctx.play.buzzer = { status: 'closed', playerId: buzzer.playerId };
      setRoundResult(ctx.play, ctx.teamOf(buzzer.playerId) ?? null);
    },
    reveal(ctx) {
      ctx.scratch.answerToken = undefined;
      ctx.play.buzzer = { status: 'closed' };
      if (ctx.play.results.length <= ctx.play.round) setRoundResult(ctx.play, null);
      ctx.play.phase = 'revealed';
    },
  },
  player: {
    buzz(ctx, playerId, data) {
      const teamId = ctx.teamOf(playerId);
      if (ctx.play.phase !== 'asking' || ctx.play.buzzer.status !== 'open' || !teamId || ctx.play.lockedTeams.includes(teamId)) return;
      if (pending(ctx).has(playerId)) return;
      pending(ctx).set(playerId, pressTime(data?.pressedAt, ctx.now(), ctx.play.openedAt));
      if (!ctx.scratch.deciding) {
        ctx.scratch.deciding = true;
        ctx.schedule(BUZZ_WINDOW_MS, () => decide(ctx));
      }
    },
  },
  view(ctx, viewer): BuzzerView {
    const { play, config } = ctx;
    const q = config.questions[play.round];
    const host = viewer.role === 'host';
    const shown = host || play.phase !== 'ready';
    return {
      type: 'buzzer',
      ...roundsView(ctx, rounds(config)),
      question:
        q && shown
          ? { prompt: q.prompt, media: q.media, answer: host || play.phase === 'revealed' ? q.answer : undefined }
          : undefined,
      buzzer: play.buzzer,
      lockedTeams: play.lockedTeams,
      answerSec: config.answerSec,
      wrong: config.wrong,
    };
  },
};

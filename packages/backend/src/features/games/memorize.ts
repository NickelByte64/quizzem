import type { MemorizeView, QuestionBase } from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import type { GameContext, Viewer } from './engine.js';
import type { RoundsPlay } from './match-state.js';

/**
 * Memory stage ("Sätze merken"): before the question, its `memorize` content is shown for a few seconds,
 * then hidden, and the round goes on to `asking` by itself. Used by the buzzer quiz, the board and the answers games.
 */
export interface MemorizePlay extends RoundsPlay {
  /** While memorizing: when the content disappears (server clock). */
  memorizeEndsAt?: number;
}

type Ctx = GameContext<unknown, MemorizePlay>;

/** Starts the round: the memory stage first if the question has one, else `ask` right away. */
export function beginRound(ctx: Ctx, q: QuestionBase | undefined, ask: () => void): void {
  if (q?.memorize) showContent(ctx, q.memorize.seconds, ask);
  else ask();
}

function showContent(ctx: Ctx, seconds: number, ask: () => void): void {
  ctx.play.phase = 'memorizing';
  ctx.play.memorizeEndsAt = ctx.now() + seconds * 1000;
  armStage(ctx, seconds * 1000, ask);
}

function armStage(ctx: Ctx, ms: number, ask: () => void): void {
  // A token, so a skip or "show again" cancels the earlier timer.
  const token = ((ctx.scratch.memorizeToken as number | undefined) ?? 0) + 1;
  ctx.scratch.memorizeToken = token;
  ctx.schedule(ms, () => {
    if (ctx.scratch.memorizeToken === token && ctx.play.phase === 'memorizing') endStage(ctx, ask);
  });
}

/** After a restart or a game switch: the stage ends when it was meant to (at once if that has passed). */
export function resumeMemorize(ctx: Ctx, ask: () => void): void {
  if (ctx.play.phase === 'memorizing' && ctx.play.memorizeEndsAt !== undefined) armStage(ctx, Math.max(0, ctx.play.memorizeEndsAt - ctx.now()), ask);
}

function endStage(ctx: Ctx, ask: () => void): void {
  // A new token (not undefined): a later "show again" must not match the timer that is still pending.
  ctx.scratch.memorizeToken = ((ctx.scratch.memorizeToken as number | undefined) ?? 0) + 1;
  ctx.play.memorizeEndsAt = undefined;
  ask();
}

/** Host: hide the content now and ask the question. */
export function skipMemorize(ctx: Ctx, ask: () => void): void {
  if (ctx.play.phase !== 'memorizing') throw new AppError('Nothing to memorize right now.');
  endStage(ctx, ask);
}

/**
 * Host: show the content again. `untouched`: nobody has answered or buzzed yet (afterwards it would be unfair).
 * `reset` clears what asking had started (buzzer, deadline); `ask` starts it again when the stage ends.
 */
export function showMemorize(ctx: Ctx, q: QuestionBase | undefined, untouched: boolean, reset: () => void, ask: () => void): void {
  if (!q?.memorize) throw new AppError('This question has no memory stage.');
  if (ctx.play.phase !== 'memorizing' && !(ctx.play.phase === 'asking' && untouched)) {
    throw new AppError('Only before anyone has answered.');
  }
  reset();
  showContent(ctx, q.memorize.seconds, ask);
}

/** The stage as `viewer` sees it: the content only for the host, the chosen audience while memorizing, and everyone after the reveal. */
export function memorizeView(q: QuestionBase | undefined, play: MemorizePlay, viewer: Viewer): MemorizeView | undefined {
  const m = q?.memorize;
  if (!m) return undefined;
  const memorizing = play.phase === 'memorizing';
  const audience = m.where === 'phones' ? viewer.role === 'player' : viewer.role === 'screen';
  const content = viewer.role === 'host' || play.phase === 'revealed' || (memorizing && audience);
  return {
    where: m.where,
    seconds: m.seconds,
    ...(memorizing ? { endsAt: play.memorizeEndsAt } : {}),
    ...(content ? { text: m.text, media: m.media } : {}),
  };
}

/** Screen and phones don't see the question while memorizing. */
export const hidesQuestion = (play: RoundsPlay, viewer: Viewer) => play.phase === 'memorizing' && viewer.role !== 'host';

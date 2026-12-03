import type { PhysicalConfig, PhysicalView, TimerMode } from '@quizzem/shared';
import { int, obj, text, winRule } from './config.js';
import { type GameModule, roundsView } from './engine.js';
import type { RoundsPlay } from './match-state.js';

interface PhysicalPlay extends RoundsPlay {
  timer: { running: boolean; startedAt?: number; elapsedMs: number };
}

const TIMER_MODES: TimerMode[] = ['none', 'stopwatch', 'countdown'];

/** Played away from the phones. Optional stopwatch/countdown on the screen; the host sets each round's winner. */
export const physicalGame: GameModule<PhysicalConfig, PhysicalPlay> = {
  normalizeConfig(raw) {
    const c = obj(raw);
    const rounds = int(c.rounds, 1, 1, 50);
    return {
      instructions: text(c.instructions, 2000),
      timer: TIMER_MODES.includes(c.timer as TimerMode) ? (c.timer as TimerMode) : 'none',
      seconds: int(c.seconds, 60, 1, 3600),
      rounds,
      winRule: winRule(c.winRule, rounds),
    };
  },
  rounds: (c) => c.rounds,
  initialPlay: () => ({ round: 0, phase: 'ready', results: [], timer: { running: false, elapsedMs: 0 } }),
  resetRound(play) {
    play.timer = { running: false, elapsedMs: 0 };
  },
  host: {
    start(ctx) {
      ctx.play.phase = 'asking';
    },
    timerStart(ctx) {
      const { timer } = ctx.play;
      if (timer.running) return;
      ctx.play.phase = 'asking';
      ctx.play.timer = { ...timer, running: true, startedAt: ctx.now() };
    },
    timerStop(ctx) {
      const { timer } = ctx.play;
      if (!timer.running || timer.startedAt === undefined) return;
      ctx.play.timer = { running: false, elapsedMs: timer.elapsedMs + ctx.now() - timer.startedAt };
    },
    timerReset(ctx) {
      ctx.play.timer = { running: false, elapsedMs: 0 };
    },
  },
  player: {},
  view(ctx): PhysicalView {
    const { config, play } = ctx;
    return {
      type: 'physical',
      ...roundsView(ctx, config.rounds),
      instructions: config.instructions,
      timer: { mode: config.timer, seconds: config.seconds, ...play.timer },
    };
  },
};

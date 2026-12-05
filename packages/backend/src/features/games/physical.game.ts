import { type PhysicalConfig, type PhysicalView, taskSchema } from '@quizzem/shared';
import { parseOrThrow } from '../../core/errors/app-error.js';
import { int, obj, winRule } from './config.js';
import { type GameModule, roundsView } from './engine.js';
import type { RoundsPlay } from './match-state.js';

interface PhysicalPlay extends RoundsPlay {
  timer: { running: boolean; startedAt?: number; elapsedMs: number };
}

/** Played away from the phones. Optional stopwatch/countdown on the screen; the host sets each round's winner. */
export const physicalGame: GameModule<PhysicalConfig, PhysicalPlay> = {
  normalizeConfig(raw) {
    const c = obj(raw);
    const rounds = int(c.rounds, 1, 1, 50);
    // Shows from before the task library (archive v1) have the task fields in the config itself.
    const task = parseOrThrow(taskSchema, c.task ?? c, 'Task');
    return {
      task,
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
      instructions: config.task.instructions,
      timer: { mode: config.task.timer, seconds: config.task.seconds, ...play.timer },
    };
  },
};

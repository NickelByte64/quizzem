import type { Buzzer, BuzzerConfig, BuzzerView } from '@quizzem/shared';
import { ShowError } from '../show/show-error.js';
import { list, obj, questionBase, text, winRule } from './config.js';
import { type GameContext, type GameModule, pressTime, roundsView, setRoundResult } from './engine.js';
import type { RoundsPlay } from './match-state.js';

/** After the first buzz arrives, wait this long for presses that were earlier but on a slower network. */
export const BUZZ_WINDOW_MS = 150;

interface BuzzerPlay extends RoundsPlay {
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
  ctx.play.buzzer = { status: 'locked', playerId: first[0], leadMs: second ? second[1] - first[1] : undefined };
}

const rounds = (c: BuzzerConfig) => c.questions.length || null;

/**
 * Buzzer quiz: host shows a question, the fastest press answers, host judges.
 * Wrong answer: that team is locked out and the buzzer reopens for the others.
 */
export const buzzerGame: GameModule<BuzzerConfig, BuzzerPlay> = {
  normalizeConfig(raw) {
    const c = obj(raw);
    const questions = list(c.questions).map((q, i) => {
      const r = obj(q);
      return { ...questionBase(r, `Question ${i + 1}`), answer: text(r.answer) };
    });
    return { questions, winRule: winRule(c.winRule, questions.length || null) };
  },
  rounds,
  initialPlay: () => ({ round: 0, phase: 'ready', results: [], buzzer: { status: 'closed' }, lockedTeams: [], openedAt: 0 }),
  resetRound(play) {
    play.buzzer = { status: 'closed' };
    play.lockedTeams = [];
  },
  host: {
    start(ctx) {
      if (ctx.play.phase !== 'ready') throw new ShowError('Round already started.');
      ctx.play.phase = 'asking';
      ctx.play.lockedTeams = [];
      open(ctx);
    },
    openBuzzer(ctx) {
      if (ctx.play.phase !== 'asking') throw new ShowError('Start the round first.');
      open(ctx);
    },
    closeBuzzer(ctx) {
      pending(ctx).clear();
      ctx.play.buzzer = { status: 'closed' };
    },
    judge(ctx, data) {
      const { buzzer } = ctx.play;
      if (buzzer.status !== 'locked' || !buzzer.playerId) throw new ShowError('Nobody has buzzed.');
      const teamId = ctx.teamOf(buzzer.playerId) ?? null;
      if (data?.correct) {
        ctx.play.buzzer = { status: 'closed', playerId: buzzer.playerId };
        setRoundResult(ctx.play, teamId);
        return;
      }
      if (teamId) ctx.play.lockedTeams.push(teamId);
      const anyoneLeft = ctx.match.teams.some((t) => !ctx.play.lockedTeams.includes(t.id));
      if (anyoneLeft) open(ctx);
      else ctx.play.buzzer = { status: 'closed' };
    },
    reveal(ctx) {
      ctx.play.buzzer = { status: 'closed' };
      if (ctx.play.results.length <= ctx.play.round) setRoundResult(ctx.play, null);
      ctx.play.phase = 'revealed';
    },
  },
  player: {
    buzz(ctx, playerId, data) {
      const teamId = ctx.teamOf(playerId);
      if (ctx.play.buzzer.status !== 'open' || !teamId || ctx.play.lockedTeams.includes(teamId)) return;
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
          ? { prompt: q.prompt, mediaId: q.mediaId, answer: host || play.phase === 'revealed' ? q.answer : undefined }
          : undefined,
      buzzer: play.buzzer,
      lockedTeams: play.lockedTeams,
    };
  },
};

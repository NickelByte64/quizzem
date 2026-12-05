import {
  type Buzzer,
  type BuzzerConfig,
  type BuzzerQuestion,
  type BuzzerRules,
  type BuzzerView,
  PICTURE_REVEALS,
  type QuestionView,
  type RevealView,
} from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { type Raw, int, obj, questions as readQuestions, winRule } from './config.js';
import { type GameContext, type GameModule, type Viewer, pressTime, roundsView, setRoundResult } from './engine.js';
import { type MemorizePlay, beginRound, hidesQuestion, memorizeView, resumeMemorize, showMemorize, skipMemorize } from './memorize.js';

/**
 * After the first buzz arrives, wait this long for presses that were earlier but on a slower network
 * (phones in Wi-Fi power saving get packets 100–300 ms late).
 */
export const BUZZ_WINDOW_MS = 250;

/** An answer timer gets this much extra before it counts as wrong (the host may already be judging). */
export const ANSWER_GRACE_MS = 300;

/** Answer timer and wrong-answer rule from untrusted config (buzzer quiz and board). Steal defaults to 5 seconds. */
export function buzzerRules(c: Raw): BuzzerRules {
  const wrong = c.wrong === 'steal' ? 'steal' : 'lockout';
  return { answerSec: int(c.answerSec, wrong === 'steal' ? 5 : 0, 0, 60), wrong };
}

/** A gradual reveal in progress (copied from the question when the round starts). */
export type GradualPlay = Omit<RevealView, 'earlyPoints'>;

export interface BuzzerPlay extends MemorizePlay {
  buzzer: Buzzer;
  lockedTeams: string[];
  openedAt: number;
  gradual?: GradualPlay;
}

/** Starts the question's gradual reveal, if it has one (pictures run on their own; snippets wait for the host). */
export function startReveal(play: BuzzerPlay, q: BuzzerQuestion | undefined, now: number): void {
  const reveal = q?.reveal;
  play.gradual = reveal
    ? {
        kind: reveal.kind,
        seconds: reveal.seconds,
        steps: reveal.steps,
        elapsedMs: 0,
        snippet: 0,
        done: false,
        ...(PICTURE_REVEALS.includes(reveal.kind) ? { startedAt: now } : {}),
      }
    : undefined;
}

/** Pauses a running picture reveal (someone is answering). */
function pauseReveal(play: BuzzerPlay, now: number): void {
  const g = play.gradual;
  if (!g?.startedAt) return;
  g.elapsedMs = Math.min(g.seconds * 1000, g.elapsedMs + now - g.startedAt);
  g.startedAt = undefined;
}

/** Resumes a paused picture reveal (the buzzer reopens). */
function resumeReveal(play: BuzzerPlay, now: number): void {
  const g = play.gradual;
  if (!g || g.done || g.startedAt || !PICTURE_REVEALS.includes(g.kind) || g.elapsedMs >= g.seconds * 1000) return;
  g.startedAt = now;
}

function finishReveal(play: BuzzerPlay): void {
  if (!play.gradual) return;
  play.gradual.startedAt = undefined;
  play.gradual.elapsedMs = play.gradual.seconds * 1000;
  play.gradual.done = true;
}

/**
 * What a correct answer is worth now: `max` points at the start, down to 1 when everything is shown.
 * Pictures: by the time shown; snippets: by the snippets played. Other questions: 1.
 */
export function revealPoints(play: BuzzerPlay, max: number, now: number): number {
  const g = play.gradual;
  if (!g || max <= 1) return 1;
  if (g.kind === 'snippets') return Math.max(1, max - Math.max(0, g.snippet - 1));
  if (!PICTURE_REVEALS.includes(g.kind)) return 1;
  const shown = Math.min(1, (g.elapsedMs + (g.startedAt ? now - g.startedAt : 0)) / (g.seconds * 1000));
  return Math.max(1, Math.ceil(max * (1 - shown)));
}

/** The reveal as clients see it. */
export function revealView(play: BuzzerPlay, earlyPoints: number): RevealView | undefined {
  return play.gradual ? { ...play.gradual, done: play.gradual.done || play.phase === 'revealed', earlyPoints } : undefined;
}

type Ctx = GameContext<BuzzerConfig, BuzzerPlay>;

/** playerId → press time of buzzes in the current decision window (not saved). */
function pending(ctx: Ctx): Map<string, number> {
  return (ctx.scratch.pending ??= new Map<string, number>()) as Map<string, number>;
}

/** Counts up, never resets: a decision timer of an earlier opening must not match a later one. */
function nextDecideToken(ctx: Ctx): number {
  const token = ((ctx.scratch.decideToken as number | undefined) ?? 0) + 1;
  ctx.scratch.decideToken = token;
  return token;
}

function open(ctx: Ctx): void {
  pending(ctx).clear();
  ctx.scratch.answerToken = undefined;
  ctx.scratch.deciding = false;
  // Closed and reopened within the window: the pending decision belongs to the old opening.
  nextDecideToken(ctx);
  ctx.play.buzzer = { status: 'open' };
  ctx.play.openedAt = ctx.now();
  resumeReveal(ctx.play, ctx.now());
}

function decide(ctx: Ctx): void {
  ctx.scratch.deciding = false;
  // Ties keep arrival order (Map insertion order + stable sort).
  const [first, second] = [...pending(ctx)].sort((a, b) => a[1] - b[1]);
  pending(ctx).clear();
  if (!first || ctx.play.buzzer.status !== 'open') return;
  pauseReveal(ctx.play, ctx.now());
  const ms = ctx.config.answerSec * 1000;
  ctx.play.buzzer = {
    status: 'locked',
    playerId: first[0],
    leadMs: second ? second[1] - first[1] : undefined,
    ...(ms ? { deadline: ctx.now() + ms } : {}),
  };
  if (ms) armAnswerTimer(ctx, ms + ANSWER_GRACE_MS);
}

function armAnswerTimer(ctx: Ctx, ms: number): void {
  const token = ((ctx.scratch.answerToken as number | undefined) ?? 0) + 1;
  ctx.scratch.answerToken = token;
  ctx.schedule(ms, () => {
    // Still waiting for the same answer: time's up counts as wrong.
    if (ctx.scratch.answerToken === token && ctx.play.buzzer.status === 'locked' && ctx.play.phase === 'asking') wrongAnswer(ctx);
  });
}

/** After a restart or a game switch (buzzer quiz and board): the memory stage and the answer timer run on. */
export function resumeBuzzer(ctx: Ctx, q: BuzzerQuestion | undefined): void {
  resumeMemorize(ctx, () => ask(ctx, q));
  const { buzzer } = ctx.play;
  if (ctx.play.phase === 'asking' && buzzer.status === 'locked' && buzzer.deadline !== undefined) {
    armAnswerTimer(ctx, Math.max(0, buzzer.deadline + ANSWER_GRACE_MS - ctx.now()));
  }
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

/** Shows the question and opens the buzzer (after the memory stage, if any). */
function ask(ctx: Ctx, q: BuzzerQuestion | undefined): void {
  ctx.play.phase = 'asking';
  ctx.play.lockedTeams = [];
  startReveal(ctx.play, q, ctx.now());
  open(ctx);
}

/** Starts a buzzer round for `q` (the buzzer quiz: the round's question; the board: the picked cell's). */
export function beginBuzzerRound(ctx: Ctx, q: BuzzerQuestion | undefined): void {
  beginRound(ctx, q, () => ask(ctx, q));
}

export function skipBuzzerMemorize(ctx: Ctx, q: BuzzerQuestion | undefined): void {
  skipMemorize(ctx, () => ask(ctx, q));
}

/** Shows the memory content again, as long as nobody has buzzed. */
export function showBuzzerMemorize(ctx: Ctx, q: BuzzerQuestion | undefined): void {
  const untouched = ctx.play.buzzer.status === 'open' && ctx.play.lockedTeams.length === 0 && pending(ctx).size === 0;
  const reset = () => {
    pending(ctx).clear();
    ctx.scratch.answerToken = undefined;
    ctx.scratch.deciding = false;
    ctx.play.buzzer = { status: 'closed' };
    ctx.play.gradual = undefined;
  };
  showMemorize(ctx, q, untouched, reset, () => ask(ctx, q));
}

/** The question as `viewer` sees it (also used by the board). */
export function buzzerQuestionView(play: BuzzerPlay, q: BuzzerQuestion, viewer: Viewer, earlyPoints: number): QuestionView {
  const memorize = memorizeView(q, play, viewer);
  if (hidesQuestion(play, viewer)) return { prompt: '', memorize };
  const host = viewer.role === 'host';
  const reveal = revealView(play, earlyPoints);
  // While a reveal runs, phones show "watch the screen" and get no media ref: with it, /media/:id would serve the
  // sharp picture (or the forward audio) to anyone opening the link. (The screen needs the original for the effect.)
  const hideMedia = viewer.role === 'player' && !!reveal && !reveal.done;
  return {
    prompt: q.prompt,
    ...(hideMedia ? {} : { media: q.media }),
    answer: host || play.phase === 'revealed' ? q.answer : undefined,
    ...(reveal ? { reveal } : {}),
    ...(memorize ? { memorize } : {}),
  };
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
    const earlyPoints = int(c.earlyPoints, 0, 0, 10);
    return {
      questions,
      ...buzzerRules(c),
      earlyPoints,
      winRule: winRule(c.winRule, questions.length || null, earlyPoints > 1 ? questions.length * earlyPoints : undefined),
    };
  },
  rounds,
  initialPlay: () => ({ round: 0, phase: 'ready', results: [], buzzer: { status: 'closed' }, lockedTeams: [], openedAt: 0 }),
  resetRound(play) {
    play.buzzer = { status: 'closed' };
    play.lockedTeams = [];
    play.gradual = undefined;
  },
  host: {
    start(ctx) {
      if (ctx.play.phase !== 'ready') throw new AppError('Round already started.');
      beginBuzzerRound(ctx, ctx.config.questions[ctx.play.round]);
    },
    skipMemorize: (ctx) => skipBuzzerMemorize(ctx, ctx.config.questions[ctx.play.round]),
    showMemorize: (ctx) => showBuzzerMemorize(ctx, ctx.config.questions[ctx.play.round]),
    revealAll(ctx) {
      if (!ctx.play.gradual) throw new AppError('This question has no gradual reveal.');
      finishReveal(ctx.play);
    },
    nextSnippet(ctx) {
      const g = ctx.play.gradual;
      if (g?.kind !== 'snippets') throw new AppError('This question has no snippets.');
      if (ctx.play.phase !== 'asking') throw new AppError('Start the round first.');
      if (g.snippet < g.steps.length) g.snippet += 1;
      const rev = (ctx.match.playback?.rev ?? 0) + 1;
      ctx.match.playback = { playing: true, rev, stopAt: g.steps[g.snippet - 1] };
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
      const teamId = ctx.teamOf(buzzer.playerId) ?? null;
      const early = 'earlyPoints' in ctx.config ? ctx.config.earlyPoints : 0;
      // Gradual reveal with early points: the answer is worth more the less was shown.
      const points = teamId && early > 1 && ctx.play.gradual ? { [teamId]: revealPoints(ctx.play, early, ctx.now()) } : undefined;
      finishReveal(ctx.play);
      setRoundResult(ctx.play, teamId, points);
    },
    reveal(ctx) {
      ctx.scratch.answerToken = undefined;
      finishReveal(ctx.play);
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
        const token = nextDecideToken(ctx);
        ctx.schedule(BUZZ_WINDOW_MS, () => {
          if (ctx.scratch.decideToken === token) decide(ctx);
        });
      }
    },
  },
  resume: (ctx) => resumeBuzzer(ctx, ctx.config.questions[ctx.play.round]),
  view(ctx, viewer): BuzzerView {
    const { play, config } = ctx;
    const q = config.questions[play.round];
    const shown = viewer.role === 'host' || play.phase !== 'ready';
    return {
      type: 'buzzer',
      ...roundsView(ctx, rounds(config)),
      question: q && shown ? buzzerQuestionView(play, q, viewer, config.earlyPoints) : undefined,
      buzzer: play.buzzer,
      lockedTeams: play.lockedTeams,
      answerSec: config.answerSec,
      wrong: config.wrong,
    };
  },
};

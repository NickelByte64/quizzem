import type { GameCommands, GameView, Role, RoundsView, WinRule } from '@quizzem/shared';
import type { MatchGame, MatchState, RoundsPlay } from './match-state.js';

export interface Viewer {
  role: Role;
  playerId?: string;
}

/** What a game module gets to work with. Mutate `play`; the service broadcasts after every command. */
export interface GameContext<C, P extends RoundsPlay> {
  config: C;
  play: P;
  game: MatchGame;
  match: MatchState;
  now(): number;
  teamOf(playerId: string): string | undefined;
  /** Runs `fn` later (then broadcasts). Cancelled when the game or round changes. */
  schedule(ms: number, fn: () => void): void;
  /** Per-round memory that is not saved (e.g. buzzes in the decision window). Cleared on round/game change. */
  scratch: Record<string, unknown>;
}

type Data<K extends keyof GameCommands> = Partial<GameCommands[K]> | undefined;

export interface GameModule<C = any, P extends RoundsPlay = any> {
  /** Fills defaults and checks a config from the DB or the editor. Throws AppError if invalid. */
  normalizeConfig(raw: unknown): C;
  /** null = unlimited. */
  rounds(config: C): number | null;
  initialPlay(config: C): P;
  /** Clears per-round fields when moving to the next round. */
  resetRound(play: P): void;
  host: { [K in keyof GameCommands]?: (ctx: GameContext<C, P>, data: Data<K>) => void };
  player: { [K in keyof GameCommands]?: (ctx: GameContext<C, P>, playerId: string, data: Data<K>) => void };
  view(ctx: GameContext<C, P>, viewer: Viewer): GameView;
  /**
   * Timers live in memory only: after a restart, or when the host comes back to this game, re-arm them from the
   * deadlines saved in `play` (memory stage, answer timer). Optional: games without timers need none.
   */
  resume?(ctx: GameContext<C, P>): void;
}

/** Round fields of every view. */
export function roundsView(ctx: GameContext<{ winRule: WinRule }, RoundsPlay>, rounds: number | null): RoundsView {
  const { play, config } = ctx;
  return {
    round: play.round,
    rounds,
    phase: play.phase,
    results: play.results,
    points: { ...Object.fromEntries(ctx.match.teams.map((t) => [t.id, 0])), ...roundTotals(play.results, play.points) },
    winRule: config.winRule,
    gameLeaderTeamId: gameLeader(config.winRule, play.results, rounds, play.points),
  };
}

/** Points per team over the finished rounds: 1 per round won, or the round's own points (see `RoundsPlay.points`). */
export function roundTotals(results: (string | null)[], points: RoundsPlay['points'] = []): Record<string, number> {
  const totals: Record<string, number> = {};
  results.forEach((winner, round) => {
    const own = points[round];
    if (own) for (const [teamId, n] of Object.entries(own)) totals[teamId] = (totals[teamId] ?? 0) + n;
    else if (winner) totals[winner] = (totals[winner] ?? 0) + 1;
  });
  return totals;
}

/** The team that has won the game by its win rule, if any. Win rules count points (a won round = 1 point). */
export function gameLeader(
  rule: WinRule,
  results: (string | null)[],
  rounds: number | null,
  points?: RoundsPlay['points'],
): string | undefined {
  const sorted = Object.entries(roundTotals(results, points)).sort((a, b) => b[1] - a[1]);
  const [top, second] = sorted;
  if (!top || top[1] === 0 || (second && second[1] === top[1])) return undefined;
  if (rule.kind === 'firstTo') return top[1] >= rule.rounds ? top[0] : undefined;
  return rounds !== null && results.length >= rounds ? top[0] : undefined;
}

/**
 * Records the current round's result (replaces it if already set).
 * `points`: when the round gives points to several teams; `teamId` is then usually null.
 */
export function setRoundResult(play: RoundsPlay, teamId: string | null, points?: Record<string, number>): void {
  play.results = play.results.slice(0, play.round);
  play.results[play.round] = teamId;
  if (points || play.points) {
    play.points = (play.points ?? []).slice(0, play.round);
    while (play.points.length < play.round) play.points.push(null);
    play.points[play.round] = points ?? null;
  }
  play.phase = 'revealed';
}

/** A press may claim at most this much network delay. Limits clock-sync errors and cheating. */
export const MAX_CLAIMED_DELAY_MS = 500;

/**
 * Press time on the server clock: the phone's claim (clock sync), clamped to
 * [arrival - MAX_CLAIMED_DELAY_MS, arrival] and to no earlier than `openedAt`.
 */
export function pressTime(pressedAt: unknown, arrival: number, openedAt: number): number {
  const claimed = typeof pressedAt === 'number' && Number.isFinite(pressedAt) ? pressedAt : arrival;
  return Math.min(arrival, Math.max(claimed, arrival - MAX_CLAIMED_DELAY_MS, openedAt));
}

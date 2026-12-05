import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { GameDef, GameSummary, MatchStatus, Player, ShowState, ShowTeam } from '@quizzem/shared';
import { type GameContext, type Viewer, setRoundResult } from '../games/engine.js';
import { type MatchGame, type MatchState, STATE_VERSION } from '../games/match-state.js';
import { gameModule } from '../games/registry.js';
import { AppError } from '../../core/errors/app-error.js';

export { AppError };

/** A playable game from its definition. Validates the config (throws AppError). */
/** A show as a match needs it: questions and tasks inline (ShowDoc). Configs are checked by the game types. */
export interface PlayableShow {
  title: string;
  teams: ShowTeam[];
  games: PlayableGame[];
}
type PlayableGame = Omit<GameDef, 'config'> & { config: unknown };

export function newGame(def: PlayableGame, points: number): MatchGame {
  const mod = gameModule(def.type);
  const config = mod.normalizeConfig(def.config);
  return { id: def.id ?? randomUUID(), title: def.title, description: def.description, type: def.type, points, config, play: mod.initialPlay(config) };
}

/**
 * Fresh state for a new match of `show` (resolved: questions and tasks inline). Game n is worth n points.
 * The match keeps this copy, so editing the show or the question bank never changes a running or past match.
 */
export function initialState(show: PlayableShow, players: Player[] = []): MatchState {
  if (show.teams.length === 0 || show.games.length === 0) throw new AppError(`Show "${show.title}" needs teams and games.`);
  return {
    version: STATE_VERSION,
    title: show.title,
    teams: show.teams.map((t) => ({ ...t, score: 0 })),
    players,
    games: show.games.map((g, i) => newGame(g, i + 1)),
    currentGameIndex: 0,
  };
}

/** Schlag-den-Raab standings: who leads, is it decided, is it a tie, who has match point. */
export function matchStatus(state: MatchState): MatchStatus {
  const remainingPoints = state.games.filter((g) => !g.winnerTeamId).reduce((sum, g) => sum + g.points, 0);
  const sorted = [...state.teams].sort((a, b) => b.score - a.score);
  const [top, second] = sorted;
  const leaderTeamId = top && (!second || top.score > second.score) ? top.id : undefined;
  const finished = remainingPoints === 0;
  const decided = !!leaderTeamId && sorted.slice(1).every((t) => t.score + remainingPoints < top.score);
  return { remainingPoints, leaderTeamId, decided, finished, tie: finished && !leaderTeamId, matchPointTeamIds: matchPoints(state, remainingPoints, decided) };
}

/** Teams that can no longer be caught if they win the current game (none once decided or the game has a winner). */
function matchPoints(state: MatchState, remainingPoints: number, decided: boolean): string[] {
  const game = state.games[state.currentGameIndex];
  if (decided || state.ended || !game || game.winnerTeamId) return [];
  const left = remainingPoints - game.points;
  return state.teams
    .filter((team) => state.teams.every((other) => other.id === team.id || other.score + left < team.score + game.points))
    .map((team) => team.id);
}

/**
 * The rules of the running match, in memory. Game types do the per-game work (see games/).
 * Every change notifies the listeners (gateway broadcasts, MatchService saves). Knows nothing about storage.
 */
@Injectable()
export class ShowService {
  private loaded?: MatchState;
  private readonly listeners = new Set<() => void>();
  private readonly timers = new Set<NodeJS.Timeout>();
  /** Unsaved per-round memory of the current game (see GameContext.scratch). */
  private scratch: Record<string, unknown> = {};

  getState(): MatchState {
    if (!this.loaded) throw new Error('No match loaded.');
    return this.loaded;
  }

  private get state(): MatchState {
    return this.getState();
  }

  /** Replaces the whole state (new or restored match). */
  load(state: MatchState): void {
    this.resetRoundMemory();
    this.loaded = state;
    this.changed();
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // ---- players ----

  hasPlayer(playerId: string): boolean {
    return this.state.players.some((p) => p.id === playerId);
  }

  join(name: unknown, teamId: unknown): Player {
    const trimmed = typeof name === 'string' ? name.trim().slice(0, 24) : '';
    if (!trimmed) throw new AppError('Please enter a name.');
    this.team(teamId);
    const player: Player = { id: randomUUID(), name: trimmed, teamId: teamId as string, connected: true };
    this.state.players.push(player);
    this.changed();
    return player;
  }

  setConnected(playerId: string, connected: boolean): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player || player.connected === connected) return;
    player.connected = connected;
    this.changed();
  }

  removePlayer(playerId: unknown): void {
    this.state.players = this.state.players.filter((p) => p.id !== playerId);
    this.changed();
  }

  // ---- match ----

  /** Final: nothing can change anymore (the host starts a new match instead). */
  end(): void {
    this.resetRoundMemory();
    this.state.ended = true;
    this.state.playback = undefined;
    this.changed();
  }

  winGame(teamId: unknown): void {
    this.assertRunning();
    const team = this.team(teamId);
    const game = this.currentGame();
    if (game.winnerTeamId) this.team(game.winnerTeamId).score -= game.points;
    game.winnerTeamId = team.id;
    team.score += game.points;
    this.changed();
  }

  awardPoints(teamId: unknown, points: unknown): void {
    this.assertRunning();
    if (typeof points !== 'number' || !Number.isInteger(points)) throw new AppError('Points must be a whole number.');
    this.team(teamId).score += points;
    this.changed();
  }

  setGame(index: unknown): void {
    this.assertRunning();
    if (typeof index !== 'number' || !this.state.games[index]) throw new AppError('Unknown game.');
    this.resetRoundMemory();
    this.state.currentGameIndex = index;
    this.state.playback = undefined;
    this.changed();
  }

  /** Play/pause/restart the current question's audio or video on the screen. */
  media(action: unknown): void {
    this.assertRunning();
    const playback = this.state.playback ?? { playing: false, rev: 0 };
    if (action === 'play') this.state.playback = { ...playback, playing: true };
    else if (action === 'pause') this.state.playback = { ...playback, playing: false };
    else if (action === 'restart') this.state.playback = { playing: true, rev: playback.rev + 1 };
    else throw new AppError('Unknown media action.');
    this.changed();
  }

  /** Tie after the last game: play a copy of `gameId` again; its winner breaks the tie. */
  addTiebreak(gameId: unknown): void {
    this.assertRunning();
    if (!matchStatus(this.state).tie) throw new AppError('Only needed when the match ends in a tie.');
    const source = this.state.games.find((g) => g.id === gameId);
    if (!source) throw new AppError('Unknown game.');
    const game = newGame(
      { id: randomUUID(), title: `Tiebreak: ${source.title}`, description: source.description, type: source.type, config: source.config },
      1,
    );
    this.state.games.push({ ...game, tiebreak: true });
    this.setGame(this.state.games.length - 1);
  }

  // ---- current game ----

  /** A command for the current game from a host or player (see GameCommands). */
  command(viewer: Viewer, message: unknown): void {
    this.assertRunning();
    const { command, data } = (message ?? {}) as { command?: unknown; data?: unknown };
    const game = this.currentGame();
    const mod = gameModule(game.type);
    const ctx = this.context(game);
    const name = String(command);

    if (viewer.role === 'host') {
      if (name === 'next') this.nextRound(game, ctx);
      else if (name === 'setResult') this.setResult(game, data);
      else {
        const run = mod.host[name as keyof typeof mod.host] as ((c: typeof ctx, d: unknown) => void) | undefined;
        if (!run) throw new AppError(`"${name}" is not part of this game.`);
        run(ctx, data);
      }
    } else if (viewer.role === 'player' && viewer.playerId) {
      const run = mod.player[name as keyof typeof mod.player] as
        | ((c: typeof ctx, p: string, d: unknown) => void)
        | undefined;
      if (!run) throw new AppError(`"${name}" is not part of this game.`);
      run(ctx, viewer.playerId, data);
    } else {
      throw new AppError('Not allowed.');
    }
    this.changed();
  }

  /** What `viewer` may see. Answers stay hidden until revealed (except for the host). */
  viewFor(viewer: Viewer): ShowState {
    const state = this.state;
    const game = this.currentGame();
    const games: GameSummary[] = state.games.map((g) => ({
      id: g.id,
      title: g.title,
      description: g.description,
      type: g.type,
      points: g.points,
      winnerTeamId: g.winnerTeamId,
      tiebreak: g.tiebreak,
    }));
    return {
      title: state.title,
      teams: state.teams,
      players: state.players,
      games,
      currentGameIndex: state.currentGameIndex,
      current: gameModule(game.type).view(this.context(game), viewer),
      match: matchStatus(state),
      playback: state.playback ?? { playing: false, rev: 0 },
      ended: !!state.ended,
    };
  }

  private nextRound(game: MatchGame, ctx: GameContext<unknown, MatchGame['play']>): void {
    const mod = gameModule(game.type);
    const rounds = mod.rounds(game.config);
    const { play } = game;
    if (play.results.length <= play.round) throw new AppError('Finish this round first.');
    if (rounds !== null && play.round + 1 >= rounds) throw new AppError('That was the last round.');
    this.resetRoundMemory();
    play.round += 1;
    play.phase = 'ready';
    this.state.playback = undefined;
    mod.resetRound(ctx.play);
  }

  private setResult(game: MatchGame, data: unknown): void {
    const teamId = (data as { teamId?: unknown } | undefined)?.teamId ?? null;
    if (teamId !== null) this.team(teamId);
    setRoundResult(game.play, teamId as string | null);
  }

  private context(game: MatchGame): GameContext<any, any> {
    return {
      config: game.config,
      play: game.play,
      game,
      match: this.state,
      now: () => Date.now(),
      teamOf: (playerId) => this.state.players.find((p) => p.id === playerId)?.teamId,
      schedule: (ms, fn) => {
        const timer = setTimeout(() => {
          this.timers.delete(timer);
          fn();
          this.changed();
        }, ms);
        this.timers.add(timer);
      },
      scratch: this.scratch,
    };
  }

  private assertRunning(): void {
    if (this.state.ended) throw new AppError('The match has ended. Start a new one.');
  }

  private resetRoundMemory(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.scratch = {};
  }

  private currentGame(): MatchGame {
    return this.state.games[this.state.currentGameIndex];
  }

  private team(teamId: unknown) {
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) throw new AppError('Unknown team.');
    return team;
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}

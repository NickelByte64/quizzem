import { randomBytes, randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type { GameDef, GameSummary, JokerSetting, JokerState, MatchStatus, Player, ShowState, ShowTeam } from '@quizzem/shared';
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
  joker?: JokerSetting;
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
export function initialState(
  show: PlayableShow,
  players: Player[] = [],
  playerSecrets: Record<string, string> = {},
  confirmedPlayers: string[] = [],
): MatchState {
  if (show.teams.length === 0 || show.games.length === 0) throw new AppError(`Show "${show.title}" needs teams and games.`);
  return {
    version: STATE_VERSION,
    title: show.title,
    teams: show.teams.map((t) => ({ ...t, score: 0 })),
    players,
    playerSecrets: Object.fromEntries(players.flatMap((p) => (playerSecrets[p.id] ? [[p.id, playerSecrets[p.id]]] : []))),
    confirmedPlayers: players.filter((p) => confirmedPlayers.includes(p.id)).map((p) => p.id),
    games: show.games.map((g, i) => newGame(g, i + 1)),
    currentGameIndex: 0,
    ...(show.joker && show.joker.kind !== 'off' ? { joker: { kind: show.joker.kind, untilGame: show.joker.untilGame }, jokers: {} } : {}),
  };
}

/** Not started yet: no round played, no winner. Jokers are played before a game starts. */
const untouched = (g: MatchGame) => !g.winnerTeamId && g.play.results.length === 0 && g.play.phase === 'ready' && g.play.round === 0;

/** A joker may still go on this game (ignoring match point, which only rules out more). */
function jokerGame(state: MatchState, g: MatchGame): boolean {
  return !!state.joker && !g.tiebreak && state.games.indexOf(g) < state.joker.untilGame && untouched(g);
}

/** What winning `game` is worth to `teamId`: twice the points with its double joker on it. */
export function gamePoints(state: MatchState, game: MatchGame, teamId: string): number {
  const doubled = state.joker?.kind === 'double' && state.jokers?.[teamId] === game.id;
  return game.points * (doubled ? 2 : 1);
}

/**
 * Extra points a team can still get from its double joker (on top of the games' points): the game it is on, if not won yet,
 * or else the biggest game it could still put it on. `except`: a game assumed to be won by another team.
 */
function jokerBonus(state: MatchState, teamId: string, except?: MatchGame): number {
  if (state.joker?.kind !== 'double') return 0;
  const used = state.jokers?.[teamId];
  if (used) {
    const g = state.games.find((game) => game.id === used);
    return g && g !== except && !g.winnerTeamId ? g.points : 0;
  }
  return Math.max(0, ...state.games.filter((g) => g !== except && jokerGame(state, g)).map((g) => g.points));
}

const MEDIA_KINDS: ReadonlySet<unknown> = new Set(['image', 'audio', 'video']);

/**
 * Media refs carry the upload's file name (for the editor). Outside the host it can give the answer away
 * ("eiffel-tower.jpg"), so it is dropped from every media ref in the view, wherever a game puts one.
 */
export function hideMediaNames<T>(view: T, viewer: Viewer): T {
  if (viewer.role === 'host') return view;
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(strip);
    if (!value || typeof value !== 'object') return value;
    const entries = Object.entries(value);
    const isMedia = 'id' in value && 'kind' in value && MEDIA_KINDS.has((value as { kind: unknown }).kind);
    return Object.fromEntries(entries.filter(([key]) => !(isMedia && key === 'name')).map(([key, v]) => [key, strip(v)]));
  };
  return strip(view) as T;
}

/** Ids of every picture in `value` (a game's config), wherever the game keeps them. */
export function imageIds(value: unknown, ids = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => imageIds(v, ids));
  else if (value && typeof value === 'object') {
    const ref = value as { id?: unknown; kind?: unknown };
    if (ref.kind === 'image' && typeof ref.id === 'string') ids.add(ref.id);
    else Object.values(value).forEach((v) => imageIds(v, ids));
  }
  return ids;
}

/** More than any living room needs; stops a script from joining thousands of fake players. */
export const MAX_PLAYERS = 100;

/** Teams with their joker on `g`, for the game list. */
function jokerTeams(state: MatchState, g: MatchGame): { jokerTeamIds?: string[] } {
  const ids = Object.entries(state.jokers ?? {}).filter(([, gameId]) => gameId === g.id).map(([teamId]) => teamId);
  return ids.length ? { jokerTeamIds: ids } : {};
}

/** Schlag-den-Raab standings: who leads, is it decided, is it a tie, who has match point. */
export function matchStatus(state: MatchState): MatchStatus {
  const remainingPoints = state.games.filter((g) => !g.winnerTeamId).reduce((sum, g) => sum + g.points, 0);
  const sorted = [...state.teams].sort((a, b) => b.score - a.score);
  const [top, second] = sorted;
  const leaderTeamId = top && (!second || top.score > second.score) ? top.id : undefined;
  const finished = remainingPoints === 0;
  // Unused double jokers can still add points: count them, or "decided" could be wrong.
  const decided = !!leaderTeamId && sorted.slice(1).every((t) => t.score + remainingPoints + jokerBonus(state, t.id) < top.score);
  return { remainingPoints, leaderTeamId, decided, finished, tie: finished && !leaderTeamId, matchPointTeamIds: matchPoints(state, remainingPoints, decided) };
}

/** Teams that can no longer be caught if they win the current game (none once decided or the game has a winner). */
function matchPoints(state: MatchState, remainingPoints: number, decided: boolean): string[] {
  const game = state.games[state.currentGameIndex];
  if (decided || state.ended || !game || game.winnerTeamId) return [];
  const left = remainingPoints - game.points;
  return state.teams
    .filter((team) =>
      state.teams.every(
        (other) => other.id === team.id || other.score + left + jokerBonus(state, other.id, game) < team.score + gamePoints(state, game, team.id),
      ),
    )
    .map((team) => team.id);
}

/** Why no joker can be played on the current game right now, or undefined if one can. */
function jokerBlocked(state: MatchState): string | undefined {
  const game = state.games[state.currentGameIndex];
  if (!state.joker) return 'This show has no jokers.';
  if (game.tiebreak) return 'No jokers in a tiebreak.';
  if (state.currentGameIndex >= state.joker.untilGame) return `Jokers only up to game ${state.joker.untilGame}.`;
  if (!untouched(game)) return 'Only before the game starts.';
  const status = matchStatus(state);
  if (status.decided || status.matchPointTeamIds.length > 0) return 'No jokers once a team has match point.';
  return undefined;
}

function jokerView(state: MatchState, joker: NonNullable<MatchState['joker']>): JokerState {
  return { ...joker, used: state.jokers ?? {}, requests: state.jokerRequests ?? [], open: !state.ended && !jokerBlocked(state) };
}

/**
 * The rules of the running match, in memory. Game types do the per-game work (see games/).
 * Every change notifies the listeners (gateway broadcasts, MatchService saves). Knows nothing about storage.
 */
@Injectable()
export class ShowService {
  private readonly logger = new Logger(ShowService.name);
  private loaded?: MatchState;
  /** `persist`: false for changes outside the match state (nothing to save, only to send). */
  private readonly listeners = new Set<(persist: boolean) => void>();
  /** Not part of the match state (never saved): see ShowState.saveProblem. */
  private saveProblem?: string;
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
    this.resumeTimers();
    this.changed();
  }

  onChange(listener: (persist: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The storage reports whether the last save worked (`undefined`) or what went wrong; the host sees it. */
  setSaveProblem(problem: string | undefined): void {
    if (problem === this.saveProblem) return;
    this.saveProblem = problem;
    this.changed(false);
  }

  // ---- players ----

  hasPlayer(playerId: string): boolean {
    return this.state.players.some((p) => p.id === playerId);
  }

  join(name: unknown, teamId: unknown): Player {
    const trimmed = typeof name === 'string' ? name.trim().slice(0, 24) : '';
    if (!trimmed) throw new AppError('Please enter a name.');
    this.team(teamId);
    // Back from a new browser (or after clearing it): take over your own seat instead of a ghost duplicate.
    // Only an offline one, so nobody can take over a player who is still playing.
    const same = this.state.players.find((p) => !p.connected && p.teamId === teamId && p.name.toLowerCase() === trimmed.toLowerCase());
    if (same) {
      same.connected = true;
      this.newSecret(same.id); // the old phone's secret no longer works
      this.changed();
      return same;
    }
    if (this.state.players.length >= MAX_PLAYERS) throw new AppError('The game is full.');
    const player: Player = { id: randomUUID(), name: trimmed, teamId: teamId as string, connected: true };
    this.state.players.push(player);
    this.newSecret(player.id);
    this.changed();
    return player;
  }

  /** The secret to give a player's own phone (after join). */
  secretOf(playerId: string): string | undefined {
    return this.state.playerSecrets?.[playerId];
  }

  /**
   * A phone says it is `playerId`: true if its secret matches. Player ids are public (everyone's state lists them),
   * so the id alone must not be enough. A player from an older save has no secret yet: the first phone gets one.
   */
  claimPlayer(playerId: string, secret: unknown): boolean {
    if (!this.hasPlayer(playerId)) return false;
    const known = this.state.playerSecrets?.[playerId];
    if (!known) {
      this.newSecret(playerId);
      return true;
    }
    const confirmed = this.state.confirmedPlayers?.includes(playerId) ?? false;
    if (typeof secret === 'string' && secret === known) {
      // The page stores secrets: from now on this player needs it.
      if (!confirmed) this.state.confirmedPlayers = [...(this.state.confirmedPlayers ?? []), playerId];
      return true;
    }
    // Never sent back yet: the phone may still run an older page that can't store it. Its id still works,
    // but a wrong secret never does.
    return !confirmed && (secret === undefined || secret === '');
  }

  /** A new secret, not confirmed yet (see confirmedPlayers). */
  private newSecret(playerId: string): void {
    this.state.playerSecrets = { ...this.state.playerSecrets, [playerId]: randomBytes(16).toString('hex') };
    this.state.confirmedPlayers = this.state.confirmedPlayers?.filter((id) => id !== playerId);
  }

  setConnected(playerId: string, connected: boolean): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player || player.connected === connected) return;
    player.connected = connected;
    this.changed();
  }

  /** Removes everyone not connected right now; returns how many. */
  removeOfflinePlayers(): number {
    const offline = this.state.players.filter((p) => !p.connected).map((p) => p.id);
    if (offline.length === 0) throw new AppError('Everyone is connected.');
    this.state.players = this.state.players.filter((p) => p.connected);
    for (const id of offline) delete this.state.playerSecrets?.[id];
    this.state.confirmedPlayers = this.state.confirmedPlayers?.filter((id) => !offline.includes(id));
    this.changed();
    return offline.length;
  }

  removePlayer(playerId: unknown): void {
    this.state.players = this.state.players.filter((p) => p.id !== playerId);
    if (typeof playerId === 'string' && this.state.playerSecrets) delete this.state.playerSecrets[playerId];
    this.state.confirmedPlayers = this.state.confirmedPlayers?.filter((id) => id !== playerId);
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
    if (game.winnerTeamId) this.team(game.winnerTeamId).score -= gamePoints(this.state, game, game.winnerTeamId);
    game.winnerTeamId = team.id;
    team.score += gamePoints(this.state, game, team.id);
    this.changed();
  }

  /** Undo a wrong winner: the points go back and the game counts as open again (remaining points, match point). */
  clearWinner(): void {
    this.assertRunning();
    const game = this.currentGame();
    if (!game.winnerTeamId) throw new AppError('This game has no winner yet.');
    this.team(game.winnerTeamId).score -= gamePoints(this.state, game, game.winnerTeamId);
    game.winnerTeamId = undefined;
    this.changed();
  }

  /** Host: play a team's joker on the current game, take it back (before the game starts), or turn down its phone's request. */
  joker(teamId: unknown, action: unknown): void {
    this.assertRunning();
    const team = this.team(teamId);
    const state = this.state;
    const game = this.currentGame();
    const requests = state.jokerRequests ?? [];
    if (action === 'dismiss') {
      state.jokerRequests = requests.filter((id) => id !== team.id);
    } else if (action === 'cancel') {
      if (!state.jokers || state.jokers[team.id] !== game.id) throw new AppError(`${team.name} has no joker on this game.`);
      if (!untouched(game)) throw new AppError('The game has started; the joker stays.');
      delete state.jokers[team.id];
    } else if (action === 'play') {
      const blocked = jokerBlocked(state);
      if (blocked) throw new AppError(blocked);
      if (state.jokers?.[team.id]) throw new AppError(`${team.name} has used its joker already.`);
      state.jokers = { ...state.jokers, [team.id]: game.id };
      state.jokerRequests = requests.filter((id) => id !== team.id);
    } else {
      throw new AppError('Unknown joker action.');
    }
    this.changed();
  }

  /** A player asks to play their team's joker on the current game (the host confirms). */
  /** False: asked already (nothing sent). */
  requestJoker(playerId: string): boolean {
    this.assertRunning();
    const teamId = this.state.players.find((p) => p.id === playerId)?.teamId;
    if (!teamId) throw new AppError('Join a team first.');
    const blocked = jokerBlocked(this.state);
    if (blocked) throw new AppError(blocked);
    if (this.state.jokers?.[teamId]) throw new AppError('Your team has used its joker already.');
    const requests = this.state.jokerRequests ?? [];
    if (requests.includes(teamId)) return false;
    this.state.jokerRequests = [...requests, teamId];
    this.changed();
    return true;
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
    // Requests are for one game.
    this.state.jokerRequests = undefined;
    this.resumeTimers();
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

  /** A command for the current game from a host or player (see GameCommands). False: it changed nothing (nothing sent). */
  command(viewer: Viewer, message: unknown): boolean {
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
        // Own properties only: "toString", "constructor" … are not commands.
        const run = Object.hasOwn(mod.host, name) ? (mod.host[name as keyof typeof mod.host] as (c: typeof ctx, d: unknown) => void) : undefined;
        if (!run) throw new AppError(`"${name}" is not part of this game.`);
        run(ctx, data);
      }
    } else if (viewer.role === 'player' && viewer.playerId) {
      const run = Object.hasOwn(mod.player, name)
        ? (mod.player[name as keyof typeof mod.player] as (c: typeof ctx, p: string, d: unknown) => void)
        : undefined;
      if (!run) throw new AppError(`"${name}" is not part of this game.`);
      // Many player commands change nothing (a late or second buzz, …): then there is nothing to send or save.
      // Player commands only touch the game's play state (and unsaved scratch).
      const before = JSON.stringify(game.play);
      run(ctx, viewer.playerId, data);
      if (JSON.stringify(game.play) === before) return false;
    } else {
      throw new AppError('Not allowed.');
    }
    this.changed();
    return true;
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
      ...jokerTeams(state, g),
    }));
    return {
      title: state.title,
      teams: state.teams,
      players: state.players,
      games,
      currentGameIndex: state.currentGameIndex,
      current: hideMediaNames(gameModule(game.type).view(this.context(game), viewer), viewer),
      match: matchStatus(state),
      playback: state.playback ?? { playing: false, rev: 0 },
      ended: !!state.ended,
      ...(state.joker ? { joker: jokerView(state, state.joker) } : {}),
      ...(viewer.role === 'host' && this.saveProblem ? { saveProblem: this.saveProblem } : {}),
      ...(viewer.role === 'screen' ? { preload: this.preloadIds() } : {}),
    };
  }

  /** The screen is trusted with the answers' pictures (it shows them anyway); phones never get this list. */
  private preloadIds(): string[] {
    const { games, currentGameIndex } = this.state;
    return [...imageIds(games.slice(currentGameIndex, currentGameIndex + 2).map((g) => g.config))];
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
        // Outside Nest's error handling: a throw here would end the process mid-show.
        const timer = setTimeout(() => {
          this.timers.delete(timer);
          try {
            fn();
          } catch (err) {
            this.logger.error('A game timer failed', err instanceof Error ? err.stack : String(err));
          }
          // Also after a failure: the clients see whatever the timer changed before it threw.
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

  /** Re-arms the current game's timers from its saved deadlines (after a restart or coming back to it). */
  private resumeTimers(): void {
    if (this.state.ended) return;
    const game = this.currentGame();
    try {
      gameModule(game.type).resume?.(this.context(game));
    } catch (err) {
      this.logger.error('Resuming the game timers failed', err instanceof Error ? err.stack : String(err));
    }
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

  /** Each listener on its own: a failing broadcast must not skip the save (and the other way round). */
  private changed(persist = true): void {
    for (const listener of this.listeners) {
      try {
        listener(persist);
      } catch (err) {
        this.logger.error('A state listener failed', err instanceof Error ? err.stack : String(err));
      }
    }
  }
}

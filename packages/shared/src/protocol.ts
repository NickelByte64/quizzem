import type { GameCommand } from './games.js';
import type { Me, Role, ShowState } from './state.js';

/** Wire format of every message (matches Nest's WsAdapter): `{ event, data }`. */
interface Msg<E extends string, D> {
  event: E;
  data: D;
}

/** Client → server. Send `hello` first after every (re)connect. */
export type ClientMessage =
  | Msg<'hello', { role: Role; playerId?: string; secret?: string; pin?: string }>
  | Msg<'join', { name: string; teamId: string }>
  /** Clock sync: server answers `time:pong` right away. `t0` = client clock. */
  | Msg<'time:ping', { t0: number }>
  /** A command for the current game (host or player commands, see GameCommands). */
  | Msg<'game', GameCommand>
  /** Current game's points go to this team (replaces an earlier winner). */
  | Msg<'host:winGame', { teamId: string }>
  /** Undo a wrong winner: the current game has no winner again, its points are taken back. */
  | Msg<'host:clearWinner', Record<string, never>>
  /** Manual correction, may be negative. */
  | Msg<'host:awardPoints', { teamId: string; points: number }>
  | Msg<'host:setGame', { index: number }>
  /** Tie at the end: append a copy of this game as tiebreak. */
  | Msg<'host:addTiebreak', { gameId: string }>
  | Msg<'host:removePlayer', { playerId: string }>
  /** Removes every player who is not connected (e.g. fake players, or people who left). */
  | Msg<'host:removeOfflinePlayers', Record<string, never>>
  /** Joker on the current game: play it for a team, take it back (before the game starts), or turn down a phone's request. */
  | Msg<'host:joker', { teamId: string; action: 'play' | 'cancel' | 'dismiss' }>
  /** A player asks to play their team's joker on the current game (the host confirms). */
  | Msg<'joker:request', Record<string, never>>
  /** Audio/video of the current question on the screen. */
  | Msg<'host:media', { action: 'play' | 'pause' | 'restart' }>
  /**
   * Ends the match (kept in the DB) and starts a fresh one of `showId` (default: same show).
   * Players stay if their team exists in the new show.
   */
  | Msg<'host:newMatch', { showId?: string }>
  /** Ends the match without starting a new one (final scores on the screen). */
  | Msg<'host:endMatch', Record<string, never>>;

/** Server → client. */
export type ServerMessage =
  | Msg<'state', { state: ShowState; me: Me }>
  | Msg<'time:pong', { t0: number; server: number }>
  | Msg<'error', { message: string }>;

export type ClientEvent = ClientMessage['event'];
export type ClientData<E extends ClientEvent> = Extract<ClientMessage, { event: E }>['data'];

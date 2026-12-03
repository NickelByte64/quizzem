import type { Me, Role, ShowState } from './state.js';

/** Wire format of every message (matches Nest's WsAdapter): `{ event, data }`. */
interface Msg<E extends string, D> {
  event: E;
  data: D;
}

/** Client → server. Send `hello` first after every (re)connect. */
export type ClientMessage =
  | Msg<'hello', { role: Role; playerId?: string; pin?: string }>
  | Msg<'join', { name: string; teamId: string }>
  /** Clock sync: server answers `time:pong` right away. `t0` = client clock. */
  | Msg<'time:ping', { t0: number }>
  /** `pressedAt` = press time on the server clock (from clock sync); missing → arrival time. */
  | Msg<'buzz', { pressedAt?: number }>
  | Msg<'host:openBuzzer', Record<string, never>>
  | Msg<'host:resetBuzzer', Record<string, never>>
  /** Current game's points go to this team (replaces an earlier winner). */
  | Msg<'host:winGame', { teamId: string }>
  /** Manual correction, may be negative. */
  | Msg<'host:awardPoints', { teamId: string; points: number }>
  | Msg<'host:setGame', { index: number }>
  | Msg<'host:removePlayer', { playerId: string }>
  /** Ends the match (kept in the DB) and starts a fresh one of the same show. Players stay. */
  | Msg<'host:newMatch', Record<string, never>>;

/** Server → client. */
export type ServerMessage =
  | Msg<'state', { state: ShowState; me: Me }>
  | Msg<'time:pong', { t0: number; server: number }>
  | Msg<'error', { message: string }>;

export type ClientEvent = ClientMessage['event'];
export type ClientData<E extends ClientEvent> = Extract<ClientMessage, { event: E }>['data'];

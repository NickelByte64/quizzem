import { Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { ClientData, Me, ServerMessage } from '@quizzem/shared';
import type { IncomingMessage } from 'node:http';
import type { Server, WebSocket } from 'ws';
import { checkHostPin, isLoopback } from '../../core/auth/pin-attempts.js';
import { isOwnOrigin } from '../../core/http/local-hosts.js';
import { MatchService } from './match.service.js';
import { AppError, ShowService } from './show.service.js';

interface Session {
  me?: Me;
  alive: boolean;
  /** The device's address, for limiting PIN guesses and joins. */
  address?: string;
  /** Messages in the current second (flood limit). */
  messages: number;
  windowStart: number;
}

const HEARTBEAT_MS = 10_000;
/** A real client sends a handful per second at most (taps, clock pings); a flooding one is cut off. */
const MAX_MESSAGES_PER_SECOND = 30;
/** Joins per device address and minute (behind the dev proxy all clients share one address). */
const MAX_JOINS_PER_MINUTE = 10;

@WebSocketGateway({
  path: '/ws',
  // Only Quizzem's own pages, by a local host name (see local-hosts.ts).
  verifyClient: (info: { origin?: string; req: IncomingMessage }) => isOwnOrigin(info.origin, info.req.headers.host),
})
export class ShowGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
  private readonly logger = new Logger(ShowGateway.name);
  private readonly sessions = new Map<WebSocket, Session>();
  private heartbeat?: NodeJS.Timeout;
  /** address → times of recent joins */
  private readonly joins = new Map<string, number[]>();

  constructor(
    private readonly show: ShowService,
    private readonly match: MatchService,
  ) {
    show.onChange(() => this.broadcast());
  }

  afterInit(_server: Server): void {
    // Phones drop off Wi-Fi without closing the socket: ping and drop silent ones.
    this.heartbeat = setInterval(() => {
      for (const [client, session] of this.sessions) {
        if (!session.alive) {
          client.terminate();
          continue;
        }
        session.alive = false;
        client.ping();
      }
    }, HEARTBEAT_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.heartbeat);
  }

  handleConnection(client: WebSocket, req?: IncomingMessage): void {
    const session: Session = { alive: true, address: req?.socket.remoteAddress, messages: 0, windowStart: Date.now() };
    this.sessions.set(client, session);
    client.on('pong', () => (session.alive = true));
    // Flood limit: a socket sending far more than any real client is closed (an honest one reconnects).
    client.on('message', () => {
      const now = Date.now();
      if (now - session.windowStart >= 1000) {
        session.windowStart = now;
        session.messages = 0;
      }
      // Once: messages that arrived together still come in after terminate().
      if (++session.messages === MAX_MESSAGES_PER_SECOND + 1) {
        this.logger.warn(`Closed a socket from ${session.address ?? 'unknown'}: more than ${MAX_MESSAGES_PER_SECOND} messages per second`);
        client.terminate();
      }
    });
  }

  handleDisconnect(client: WebSocket): void {
    const playerId = this.sessions.get(client)?.me?.playerId;
    this.sessions.delete(client);
    if (playerId) this.show.setConnected(playerId, this.isOnline(playerId));
  }

  @SubscribeMessage('hello')
  hello(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'hello'>): void {
    const session = this.session(client);
    // The screen sees what phones must not (memorize content, originals during reveals, upcoming pictures):
    // from another device than the host's computer it needs the PIN too.
    if (data?.role === 'host' || (data?.role === 'screen' && !isLoopback(session.address))) {
      const check = checkHostPin(session.address, data.pin);
      if (!check.ok) {
        session.me = undefined;
        return this.send(client, { event: 'error', data: { message: check.message } });
      }
    }
    if (data?.role !== 'host' && data?.role !== 'screen' && data?.role !== 'player') return;

    // The player id is public: only the phone with the matching secret is that player (else: the join form).
    const playerId =
      data.role === 'player' && typeof data.playerId === 'string' && this.show.claimPlayer(data.playerId, data.secret) ? data.playerId : undefined;
    const secret = playerId && this.show.secretOf(playerId);
    session.me = { role: data.role, playerId, ...(secret ? { secret } : {}) };
    if (playerId) this.show.setConnected(playerId, true);
    this.sendState(client, session.me);
  }

  @SubscribeMessage('join')
  join(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'join'>): void {
    this.run(client, 'player', (me) => {
      if (me.playerId) throw new AppError('Already joined.');
      this.countJoin(this.session(client).address);
      const player = this.show.join(data?.name, data?.teamId);
      me.playerId = player.id;
      me.secret = this.show.secretOf(player.id);
      // A taken-over seat: the old phone's secret is invalid now, so it goes back to the join form.
      for (const [other, session] of this.sessions) {
        if (other !== client && session.me?.playerId === player.id) {
          session.me.playerId = undefined;
          session.me.secret = undefined;
          this.sendState(other, session.me);
        }
      }
      // join() broadcast before the id was known: resend so this client sees itself joined.
      this.sendState(client, me);
    });
  }

  @SubscribeMessage('time:ping')
  timePing(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'time:ping'>): void {
    if (typeof data?.t0 !== 'number') return;
    this.send(client, { event: 'time:pong', data: { t0: data.t0, server: Date.now() } });
  }

  /** Current game's commands; the game type checks who may send what. */
  @SubscribeMessage('game')
  game(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'game'>): void {
    const me = this.session(client).me;
    if (me?.role === 'player' && !me.playerId) return;
    this.run(client, me?.role === 'host' ? 'host' : 'player', (viewer) => {
      // Nothing changed, so nothing was broadcast: still answer the sender (its client waits for a reply).
      if (!this.show.command(viewer, data)) this.sendState(client, viewer);
    });
  }

  @SubscribeMessage('host:winGame')
  winGame(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:winGame'>): void {
    this.run(client, 'host', () => this.show.winGame(data?.teamId));
  }

  @SubscribeMessage('host:clearWinner')
  clearWinner(@ConnectedSocket() client: WebSocket): void {
    this.run(client, 'host', () => this.show.clearWinner());
  }

  @SubscribeMessage('host:awardPoints')
  awardPoints(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:awardPoints'>): void {
    this.run(client, 'host', () => this.show.awardPoints(data?.teamId, data?.points));
  }

  @SubscribeMessage('host:setGame')
  setGame(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:setGame'>): void {
    this.run(client, 'host', () => this.show.setGame(data?.index));
  }

  @SubscribeMessage('host:addTiebreak')
  addTiebreak(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:addTiebreak'>): void {
    this.run(client, 'host', () => this.show.addTiebreak(data?.gameId));
  }

  @SubscribeMessage('host:joker')
  joker(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:joker'>): void {
    this.run(client, 'host', () => this.show.joker(data?.teamId, data?.action));
  }

  @SubscribeMessage('joker:request')
  requestJoker(@ConnectedSocket() client: WebSocket): void {
    this.run(client, 'player', (me) => {
      if (!me.playerId) throw new AppError('Join a team first.');
      if (!this.show.requestJoker(me.playerId)) this.sendState(client, me);
    });
  }

  @SubscribeMessage('host:media')
  media(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:media'>): void {
    this.run(client, 'host', () => this.show.media(data?.action));
  }

  @SubscribeMessage('host:removeOfflinePlayers')
  removeOfflinePlayers(@ConnectedSocket() client: WebSocket): void {
    // Offline players have no open connection, so no phone needs to go back to the join form.
    this.run(client, 'host', () => void this.show.removeOfflinePlayers());
  }

  @SubscribeMessage('host:removePlayer')
  removePlayer(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:removePlayer'>): void {
    this.run(client, 'host', () => {
      // Their phones fall back to the join form.
      for (const session of this.sessions.values()) {
        if (session.me?.playerId === data?.playerId) {
          session.me.playerId = undefined;
          session.me.secret = undefined;
        }
      }
      this.show.removePlayer(data?.playerId);
    });
  }

  @SubscribeMessage('host:newMatch')
  async newMatch(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:newMatch'>): Promise<void> {
    if (this.session(client).me?.role !== 'host') {
      return this.send(client, { event: 'error', data: { message: 'Not allowed.' } });
    }
    try {
      await this.match.newMatch(typeof data?.showId === 'string' ? data.showId : undefined);
    } catch (err) {
      if (err instanceof AppError) return this.send(client, { event: 'error', data: { message: err.message } });
      this.logger.error('Starting a new match failed', err as Error);
      return this.send(client, { event: 'error', data: { message: 'Could not start a new match.' } });
    }
    // Players whose team is not in the new show are gone: their phones go back to the join form.
    for (const session of this.sessions.values()) {
      if (session.me?.playerId && !this.show.hasPlayer(session.me.playerId)) {
        session.me.playerId = undefined;
        session.me.secret = undefined;
      }
    }
    this.broadcast();
  }

  @SubscribeMessage('host:endMatch')
  async endMatch(@ConnectedSocket() client: WebSocket): Promise<void> {
    if (this.session(client).me?.role !== 'host') {
      return this.send(client, { event: 'error', data: { message: 'Not allowed.' } });
    }
    try {
      await this.match.endMatch();
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      this.send(client, { event: 'error', data: { message: err.message } });
    }
  }

  /** Throws once an address joined too often within the last minute. */
  private countJoin(address = 'unknown'): void {
    const now = Date.now();
    const recent = (this.joins.get(address) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= MAX_JOINS_PER_MINUTE) throw new AppError('Too many joins from this device. Try again in a minute.');
    this.joins.set(address, [...recent, now]);
  }

  /** Runs a command if the sender has the role; sends rule violations back to it. */
  private run(client: WebSocket, role: Me['role'], fn: (me: Me) => void): void {
    const me = this.session(client).me;
    if (me?.role !== role) return this.send(client, { event: 'error', data: { message: 'Not allowed.' } });
    try {
      fn(me);
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      this.send(client, { event: 'error', data: { message: err.message } });
    }
  }

  private broadcast(): void {
    for (const [client, session] of this.sessions) {
      if (session.me) this.sendState(client, session.me);
    }
  }

  private sendState(client: WebSocket, me: Me): void {
    this.send(client, { event: 'state', data: { state: this.show.viewFor(me), me } });
  }

  private send(client: WebSocket, message: ServerMessage): void {
    if (client.readyState === client.OPEN) client.send(JSON.stringify(message));
  }

  private session(client: WebSocket): Session {
    let session = this.sessions.get(client);
    if (!session) {
      session = { alive: true, messages: 0, windowStart: Date.now() };
      this.sessions.set(client, session);
    }
    return session;
  }

  private isOnline(playerId: string): boolean {
    return [...this.sessions.values()].some((s) => s.me?.playerId === playerId);
  }
}

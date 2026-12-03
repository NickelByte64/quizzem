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
import type { ClientData, Me, ServerMessage, ShowState } from '@quizzem/shared';
import type { Server, WebSocket } from 'ws';
import { MatchService } from './match.service.js';
import { ShowError, ShowService } from './show.service.js';

interface Session {
  me?: Me;
  alive: boolean;
}

const HEARTBEAT_MS = 10_000;

@WebSocketGateway({ path: '/ws' })
export class ShowGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
  private readonly logger = new Logger(ShowGateway.name);
  private readonly sessions = new Map<WebSocket, Session>();
  private readonly hostPin = process.env.HOST_PIN ?? '1234';
  private heartbeat?: NodeJS.Timeout;

  constructor(
    private readonly show: ShowService,
    private readonly match: MatchService,
  ) {
    show.onChange(() => this.broadcast());
  }

  afterInit(_server: Server): void {
    if (!process.env.HOST_PIN) this.logger.warn('HOST_PIN not set, using 1234');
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

  handleConnection(client: WebSocket): void {
    const session: Session = { alive: true };
    this.sessions.set(client, session);
    client.on('pong', () => (session.alive = true));
  }

  handleDisconnect(client: WebSocket): void {
    const playerId = this.sessions.get(client)?.me?.playerId;
    this.sessions.delete(client);
    if (playerId) this.show.setConnected(playerId, this.isOnline(playerId));
  }

  @SubscribeMessage('hello')
  hello(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'hello'>): void {
    const session = this.session(client);
    if (data?.role === 'host' && data.pin !== this.hostPin) {
      session.me = undefined;
      return this.send(client, { event: 'error', data: { message: 'Wrong PIN.' } });
    }
    if (data?.role !== 'host' && data?.role !== 'screen' && data?.role !== 'player') return;

    const playerId =
      data.role === 'player' && data.playerId && this.show.hasPlayer(data.playerId) ? data.playerId : undefined;
    session.me = { role: data.role, playerId };
    if (playerId) this.show.setConnected(playerId, true);
    this.sendState(client, session.me);
  }

  @SubscribeMessage('join')
  join(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'join'>): void {
    this.run(client, 'player', (me) => {
      if (me.playerId) throw new ShowError('Already joined.');
      const player = this.show.join(data?.name, data?.teamId);
      me.playerId = player.id;
      // join() broadcast before the id was known: resend so this client sees itself joined.
      this.sendState(client, me);
    });
  }

  @SubscribeMessage('time:ping')
  timePing(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'time:ping'>): void {
    if (typeof data?.t0 !== 'number') return;
    this.send(client, { event: 'time:pong', data: { t0: data.t0, server: Date.now() } });
  }

  @SubscribeMessage('buzz')
  buzz(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'buzz'>): void {
    this.run(client, 'player', (me) => {
      if (me.playerId) this.show.buzz(me.playerId, data?.pressedAt);
    });
  }

  @SubscribeMessage('host:openBuzzer')
  openBuzzer(@ConnectedSocket() client: WebSocket): void {
    this.run(client, 'host', () => this.show.openBuzzer());
  }

  @SubscribeMessage('host:resetBuzzer')
  resetBuzzer(@ConnectedSocket() client: WebSocket): void {
    this.run(client, 'host', () => this.show.resetBuzzer());
  }

  @SubscribeMessage('host:winGame')
  winGame(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:winGame'>): void {
    this.run(client, 'host', () => this.show.winGame(data?.teamId));
  }

  @SubscribeMessage('host:awardPoints')
  awardPoints(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:awardPoints'>): void {
    this.run(client, 'host', () => this.show.awardPoints(data?.teamId, data?.points));
  }

  @SubscribeMessage('host:setGame')
  setGame(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:setGame'>): void {
    this.run(client, 'host', () => this.show.setGame(data?.index));
  }

  @SubscribeMessage('host:removePlayer')
  removePlayer(@ConnectedSocket() client: WebSocket, @MessageBody() data: ClientData<'host:removePlayer'>): void {
    this.run(client, 'host', () => {
      // Their phones fall back to the join form.
      for (const session of this.sessions.values()) {
        if (session.me?.playerId === data?.playerId) session.me.playerId = undefined;
      }
      this.show.removePlayer(data?.playerId);
    });
  }

  @SubscribeMessage('host:newMatch')
  async newMatch(@ConnectedSocket() client: WebSocket): Promise<void> {
    if (this.session(client).me?.role !== 'host') {
      return this.send(client, { event: 'error', data: { message: 'Not allowed.' } });
    }
    try {
      await this.match.newMatch();
    } catch (err) {
      this.logger.error('Starting a new match failed', err as Error);
      this.send(client, { event: 'error', data: { message: 'Could not start a new match.' } });
    }
  }

  /** Runs a command if the sender has the role; sends rule violations back to it. */
  private run(client: WebSocket, role: Me['role'], fn: (me: Me) => void): void {
    const me = this.session(client).me;
    if (me?.role !== role) return this.send(client, { event: 'error', data: { message: 'Not allowed.' } });
    try {
      fn(me);
    } catch (err) {
      if (!(err instanceof ShowError)) throw err;
      this.send(client, { event: 'error', data: { message: err.message } });
    }
  }

  private broadcast(): void {
    for (const [client, session] of this.sessions) {
      if (session.me) this.sendState(client, session.me);
    }
  }

  private sendState(client: WebSocket, me: Me): void {
    this.send(client, { event: 'state', data: { state: this.viewFor(me), me } });
  }

  /** Per-role view of the state. Nothing is hidden yet (answers will be). */
  private viewFor(_me: Me): ShowState {
    return this.show.getState();
  }

  private send(client: WebSocket, message: ServerMessage): void {
    if (client.readyState === client.OPEN) client.send(JSON.stringify(message));
  }

  private session(client: WebSocket): Session {
    let session = this.sessions.get(client);
    if (!session) {
      session = { alive: true };
      this.sessions.set(client, session);
    }
    return session;
  }

  private isOnline(playerId: string): boolean {
    return [...this.sessions.values()].some((s) => s.me?.playerId === playerId);
  }
}

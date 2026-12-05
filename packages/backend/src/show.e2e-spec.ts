import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ClientMessage, Me, ServerMessage, ShowState } from '@quizzem/shared';
import WebSocket from 'ws';

/**
 * A whole game night in miniature, against the built backend (`dist/`, run `nest build` first: `pnpm test:e2e`
 * does). A host, a screen and two phones connect over WebSocket like the real pages and play a two-game show to
 * the end: PIN, joining, buzzer, answers, reconnecting, scores, end of match.
 */

const PIN = '424242';
let server: ChildProcess;
let dir: string;
let base: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'quizzem-e2e-'));
  const port = await freePort();
  base = `127.0.0.1:${port}`;
  server = spawn(process.execPath, ['dist/main.js'], {
    env: { ...process.env, QUIZZEM_DATA_DIR: dir, BACKEND_PORT: String(port), HOST_PIN: PIN, QUIZZEM_OPEN: '0', NODE_ENV: 'test' },
    stdio: 'ignore',
  });
  await waitFor(async () => (await fetch(`http://${base}/api/info`).catch(() => undefined))?.ok === true, 20_000);
}, 30_000);

afterAll(async () => {
  // Windows keeps the data folder locked until the process has really exited.
  if (server && server.exitCode === null) await new Promise((resolve) => server.once('exit', resolve).kill());
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

/** One connection, like a page: keeps the latest state, the last error. */
class Client {
  readonly ws: WebSocket;
  state?: ShowState;
  me?: Me;
  error?: string;
  private readonly opened: Promise<void>;

  constructor() {
    this.ws = new WebSocket(`ws://${base}/ws`);
    this.opened = new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
    this.ws.on('message', (raw) => {
      const msg = JSON.parse((raw as Buffer).toString('utf8')) as ServerMessage;
      if (msg.event === 'state') {
        this.state = msg.data.state;
        this.me = msg.data.me;
      } else if (msg.event === 'error') this.error = msg.data.message;
    });
  }

  static async open(hello: Extract<ClientMessage, { event: 'hello' }>['data']): Promise<Client> {
    const client = new Client();
    await client.opened;
    client.send({ event: 'hello', data: hello });
    return client;
  }

  send(msg: ClientMessage): void {
    this.ws.send(JSON.stringify(msg));
  }

  game(command: string, data: object = {}): void {
    this.send({ event: 'game', data: { command, data } } as ClientMessage);
  }

  /** Waits until the state (or anything else) matches. */
  until(check: (c: Client) => boolean, what: string): Promise<void> {
    return waitFor(() => check(this), 5000, what);
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      if (this.ws.readyState === WebSocket.CLOSED) return resolve();
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

it('plays a show from joining to the final scores', async () => {
  // A show made in the editor (REST with the PIN).
  const headers = { 'content-type': 'application/json', 'x-host-pin': PIN };
  expect((await fetch(`http://${base}/api/shows`, { method: 'POST' })).status).toBe(401);
  const created = (await (await fetch(`http://${base}/api/shows`, { method: 'POST', headers })).json()) as { id: string };
  const saved = await fetch(`http://${base}/api/shows/${created.id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      title: 'E2E Night',
      teams: [
        { id: 'red', name: 'Red' },
        { id: 'blue', name: 'Blue' },
      ],
      games: [
        { title: 'Buzz', type: 'buzzer', config: { questions: [{ prompt: 'Red planet?', answer: 'Mars' }] } },
        { title: 'Pick', type: 'choice', config: { questions: [{ prompt: '2 + 2?', options: ['4', '5'], correct: 0 }] } },
      ],
    }),
  });
  expect(saved.status).toBe(200);

  // The host needs the PIN; then starts a match of this show.
  const intruder = await Client.open({ role: 'host', pin: '000000' });
  await intruder.until((c) => c.error === 'Wrong PIN.', 'wrong PIN refused');
  await intruder.close();
  const host = await Client.open({ role: 'host', pin: PIN });
  await host.until((c) => c.me?.role === 'host', 'host connected');
  host.send({ event: 'host:newMatch', data: { showId: created.id } });
  await host.until((c) => c.state?.title === 'E2E Night', 'match of the new show');

  // The screen on the host's computer needs no PIN.
  const screen = await Client.open({ role: 'screen' });
  await screen.until((c) => c.state?.title === 'E2E Night', 'screen connected');

  // Two phones join, one per team.
  const mia = await Client.open({ role: 'player' });
  mia.send({ event: 'join', data: { name: 'Mia', teamId: 'red' } });
  await mia.until((c) => !!c.me?.playerId && !!c.me.secret, 'Mia joined');
  let ben = await Client.open({ role: 'player' });
  ben.send({ event: 'join', data: { name: 'Ben', teamId: 'blue' } });
  await ben.until((c) => !!c.me?.playerId, 'Ben joined');
  await host.until((c) => c.state?.players.length === 2 && c.state.players.every((p) => p.connected), 'host sees both');

  // Game 1, buzzer: the screen sees the question only once the round starts; Mia buzzes and is right.
  expect(screen.state?.current.type === 'buzzer' && screen.state.current.question).toBeFalsy();
  host.game('start');
  await screen.until((c) => c.state?.current.type === 'buzzer' && c.state.current.question?.prompt === 'Red planet?', 'question on screen');
  expect(mia.state?.current.type === 'buzzer' && mia.state.current.question?.answer).toBeFalsy(); // no answer on phones
  mia.game('buzz', {});
  await host.until((c) => c.state?.current.type === 'buzzer' && c.state.current.buzzer.playerId === mia.me?.playerId, 'Mia buzzed first');
  host.game('judge', { correct: true });
  await host.until((c) => c.state?.current.results[0] === 'red', 'round to Red');
  host.send({ event: 'host:winGame', data: { teamId: 'red' } });
  await screen.until((c) => c.state?.teams.find((t) => t.id === 'red')?.score === 1, 'Red has a point');

  // Ben's phone drops and comes back: same seat (his secret proves it's him).
  const benId = ben.me!.playerId!;
  const benSecret = ben.me!.secret!;
  await ben.close();
  await host.until((c) => c.state?.players.find((p) => p.id === benId)?.connected === false, 'Ben offline');
  ben = await Client.open({ role: 'player', playerId: benId, secret: benSecret });
  await ben.until((c) => c.me?.playerId === benId, 'Ben back in his seat');
  await host.until((c) => c.state?.players.length === 2 && c.state.players.every((p) => p.connected), 'Ben online again');

  // Game 2, multiple choice: both answer, only Ben is right.
  host.send({ event: 'host:setGame', data: { index: 1 } });
  await host.until((c) => c.state?.current.type === 'choice', 'choice game');
  host.game('start');
  await mia.until((c) => c.state?.current.type === 'choice' && c.state.current.phase === 'asking', 'asking');
  mia.game('answer', { value: 1 });
  ben.game('answer', { value: 0 });
  await host.until((c) => c.state?.current.type === 'choice' && c.state.current.answeredCount === 2, 'both answered');
  host.game('reveal');
  await ben.until((c) => c.state?.current.type === 'choice' && c.state.current.correct === 0, 'answer revealed on the phone');
  host.send({ event: 'host:winGame', data: { teamId: 'blue' } });

  // End of the match: the final scores everywhere.
  host.send({ event: 'host:endMatch', data: {} });
  await screen.until((c) => !!c.state?.ended, 'match ended');
  const [buzz, pick] = screen.state!.games;
  expect(buzz.winnerTeamId).toBe('red');
  expect(pick.winnerTeamId).toBe('blue');
  expect(Object.fromEntries(screen.state!.teams.map((t) => [t.id, t.score]))).toEqual({ red: buzz.points, blue: pick.points });

  await Promise.all([host, screen, mia, ben].map((c) => c.close()));
}, 60_000);

async function waitFor(check: () => boolean | Promise<boolean>, ms: number, what = 'condition'): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for: ${what}`);
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
      .once('error', reject)
      .listen(0, '127.0.0.1', () => {
        const { port } = probe.address() as { port: number };
        probe.close(() => resolve(port));
      });
  });
}

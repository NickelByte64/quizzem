import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { WsAdapter } from '@nestjs/platform-ws';
import { serveFrontend } from './core/app/frontend.js';
import { lanIps } from './core/app/lan.js';
import { isProduction, isSea } from './core/app/runtime.js';
import { AppModule } from './app.module.js';
import { hostPin } from './core/auth/host-pin.js';
import { FileLogger, logFile } from './core/app/file-logger.js';
import { claimInstance, isAlive, quizzemAnswers } from './core/app/single-instance.js';
import { dataDir } from './core/db/data-dir.js';
import { jsonBodies } from './core/http/json-bodies.js';
import { localHostsOnly } from './core/http/local-hosts.js';

const fileLogger = new FileLogger();
// The packaged app prints its own welcome; Nest's startup log would bury it.
if (isSea()) fileLogger.setLogLevels(['error', 'warn', 'fatal']);
// Also for `new Logger(...)` before (and outside) the Nest app, e.g. a failed start.
Logger.overrideLogger(fileLogger);
const logger = new Logger('Quizzem');

/**
 * Last line of defense during a show: log (to the file too) and keep running. The match lives in memory and is
 * saved continuously; ending the process would cost the evening more than a possibly odd state after one bug.
 * (Node's default ends the process on both.)
 */
process.on('uncaughtException', (err) => logger.error('Uncaught error, still running', err.stack ?? String(err)));
process.on('unhandledRejection', (reason) =>
  logger.error('Unhandled promise rejection, still running', reason instanceof Error ? (reason.stack ?? reason.message) : String(reason)),
);

async function bootstrap() {
  // Before Nest starts: a second instance must not restore (and then overwrite) the running match.
  let setPort: ((port: number) => void) | undefined;
  if (isProduction()) {
    const claim = await claimInstance({
      dir: dataDir(),
      pid: process.pid,
      isAlive,
      answers: quizzemAnswers,
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    });
    if (claim.kind === 'running') return alreadyRunning(claim.port);
    setPort = claim.setPort;
    process.on('exit', claim.release);
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: fileLogger, bodyParser: false });
  app.disable('x-powered-by');
  app.use(localHostsOnly);
  app.use(jsonBodies);
  app.useWebSocketAdapter(new WsAdapter(app));
  // Ctrl+C / SIGTERM run the shutdown hooks: the match is saved, the DB closed.
  app.enableShutdownHooks();
  if (isProduction()) {
    const from = serveFrontend(app);
    if (from) logger.log(`Serving the app (${from})`);
    else logger.warn('No built frontend found: run "pnpm build" first');
  }

  // Not PORT: tools that start the whole dev setup set PORT for the frontend.
  const wanted = Number(process.env.BACKEND_PORT ?? 3000);
  // In development a busy port is an error (Vite proxies to it); the packaged app takes the next free one.
  const port = isProduction() ? await freePort(wanted) : wanted;
  await app.listen(port);
  setPort?.(port);
  if (isProduction()) welcome(port);
}

/** Double-clicked again: show the running one instead of starting a second. */
function alreadyRunning(port: number): void {
  const host = `http://localhost:${port}/host`;
  const open = process.env.QUIZZEM_OPEN ? process.env.QUIZZEM_OPEN === '1' : isSea();
  console.log(`\n  Quizzem is already running: ${host}${open ? '\n  Opening it in the browser.' : ''}\n`);
  if (open) openBrowser(`${host}?pin=${encodeURIComponent(hostPin())}`);
  // Leave the message readable for a moment before the window closes.
  setTimeout(() => process.exit(0), isSea() ? 3000 : 0);
}

async function freePort(port: number): Promise<number> {
  for (let p = port; p < port + 10; p++) {
    const free = await new Promise<boolean>((resolve) => {
      const probe = createServer()
        .once('error', () => resolve(false))
        .listen(p, () => probe.close(() => resolve(true)));
    });
    if (free) return p;
  }
  return port; // let listen() report the error
}

function welcome(port: number): void {
  const pin = hostPin();
  const host = `http://localhost:${port}/host`;
  const join = lanIps().map((ip) => `http://${ip}:${port}/play`);
  console.log(
    [
      '',
      '  Quizzem is running.',
      '',
      `  Host:    ${host}   (PIN ${pin})`,
      `  Screen:  http://localhost:${port}/screen`,
      `  Players: ${join[0] ?? '(no network found)'}`,
      ...join.slice(1).map((url) => `           ${url}`),
      '',
      `  Errors are written to ${logFile()}`,
      isSea() ? '  Close this window to stop Quizzem.' : '  Press Ctrl+C to stop.',
      '',
    ].join('\n'),
  );
  // QUIZZEM_OPEN=0/1 overrides: the packaged app opens the browser by default.
  if (process.env.QUIZZEM_OPEN ? process.env.QUIZZEM_OPEN === '1' : isSea()) openBrowser(`${host}?pin=${encodeURIComponent(pin)}`);
}

function openBrowser(url: string): void {
  // explorer.exe opens http URLs in the default browser (no cmd quoting pitfalls).
  const cmd = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  try {
    spawn(cmd, [url], { stdio: 'ignore', detached: true, windowsHide: true })
      .on('error', () => undefined)
      .unref();
  } catch {
    // No browser: the URL is printed above.
  }
}

// Not top-level await: the one-file app bundles this as CommonJS.
bootstrap().catch((err: unknown) => {
  logger.error(err);
  process.exit(1);
});

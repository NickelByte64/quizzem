import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** What `<dataDir>/quizzem.lock` holds: who runs, and (once listening) where. */
interface Lock {
  pid: number;
  port?: number;
}

export interface Deps {
  dir: string;
  pid: number;
  /** Is a process with this id running? */
  isAlive: (pid: number) => boolean;
  /** Does Quizzem answer on this port? */
  answers: (port: number) => Promise<boolean>;
  sleep: (ms: number) => Promise<void>;
}

/** How long to wait for an instance that is still starting (lock without port yet). */
const STARTING_MS = 15_000;
const POLL_MS = 250;

export type Claim =
  /** We are the only one: tell the lock our port once listening; the lock goes away on exit. */
  | { kind: 'claimed'; setPort: (port: number) => void; release: () => void }
  /** Quizzem already runs (same data, so same match) and answers here. */
  | { kind: 'running'; port: number };

/**
 * One app per data dir: a second start (double-click while loading) would restore the same match on the next port
 * and both would overwrite each other's saves. The lock file is created exclusively; a lock of a dead process,
 * or of a live one that never answers (pid reused after a crash), is taken over.
 */
export async function claimInstance(deps: Deps): Promise<Claim> {
  const file = join(deps.dir, 'quizzem.lock');
  const write = (lock: Lock, flag: 'wx' | 'w') => writeFileSync(file, JSON.stringify(lock), { flag });
  const claimed = (): Claim => ({
    kind: 'claimed',
    setPort: (port) => write({ pid: deps.pid, port }, 'w'),
    release: () => {
      try {
        if (read(file)?.pid === deps.pid) unlinkSync(file);
      } catch {
        // Already gone.
      }
    },
  });

  for (let waited = 0; ; ) {
    try {
      write({ pid: deps.pid }, 'wx');
      return claimed();
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
    const lock = read(file);
    if (lock && lock.pid !== deps.pid && deps.isAlive(lock.pid)) {
      if (lock.port !== undefined && (await deps.answers(lock.port))) return { kind: 'running', port: lock.port };
      if (waited < STARTING_MS) {
        // Still starting (no port yet, or not listening yet): give it a moment.
        await deps.sleep(POLL_MS);
        waited += POLL_MS;
        continue;
      }
    }
    // Stale (dead, never answered, or unreadable): take it over.
    write({ pid: deps.pid }, 'w');
    return claimed();
  }
}

function read(file: string): Lock | undefined {
  try {
    const lock = JSON.parse(readFileSync(file, 'utf8')) as Partial<Lock>;
    return typeof lock.pid === 'number' ? { pid: lock.pid, port: typeof lock.port === 'number' ? lock.port : undefined } : undefined;
  } catch {
    return undefined;
  }
}

/** Real process check: signal 0 tests for existence only. */
export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM: it exists, but belongs to someone else.
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Real probe: `/api/info` of a Quizzem says `app: "quizzem"`. */
export async function quizzemAnswers(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/info`, { signal: AbortSignal.timeout(1000) });
    return res.ok && ((await res.json()) as { app?: unknown }).app === 'quizzem';
  } catch {
    return false;
  }
}

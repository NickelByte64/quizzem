import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Deps, claimInstance } from './single-instance.js';

describe('single instance', () => {
  let dir: string;
  const lockFile = () => join(dir, 'quizzem.lock');
  const lock = () => JSON.parse(readFileSync(lockFile(), 'utf8')) as { pid: number; port?: number };
  const deps = (over: Partial<Deps> = {}): Deps => ({
    dir,
    pid: 100,
    isAlive: () => false,
    answers: async () => false,
    sleep: async () => undefined,
    ...over,
  });

  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'quizzem-lock-'))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('the first start claims the lock, adds its port, and removes it on release', async () => {
    const claim = await claimInstance(deps());
    expect(claim.kind).toBe('claimed');
    if (claim.kind !== 'claimed') return;
    expect(lock()).toEqual({ pid: 100 });
    claim.setPort(3001);
    expect(lock()).toEqual({ pid: 100, port: 3001 });
    claim.release();
    expect(existsSync(lockFile())).toBe(false);
  });

  it('a second start finds the running one (even on another port)', async () => {
    writeFileSync(lockFile(), JSON.stringify({ pid: 7, port: 3001 }));
    const claim = await claimInstance(deps({ isAlive: (pid) => pid === 7, answers: async (port) => port === 3001 }));
    expect(claim).toEqual({ kind: 'running', port: 3001 });
    expect(lock()).toEqual({ pid: 7, port: 3001 }); // untouched
  });

  it('waits for an instance that is still starting', async () => {
    writeFileSync(lockFile(), JSON.stringify({ pid: 7 }));
    let polls = 0;
    const claim = await claimInstance(
      deps({
        isAlive: () => true,
        answers: async () => true,
        sleep: async () => {
          if (++polls === 3) writeFileSync(lockFile(), JSON.stringify({ pid: 7, port: 3000 }));
        },
      }),
    );
    expect(claim).toEqual({ kind: 'running', port: 3000 });
  });

  it('takes over a lock of a crashed app, or of a live process that never answers (pid reused)', async () => {
    writeFileSync(lockFile(), JSON.stringify({ pid: 7, port: 3000 }));
    expect((await claimInstance(deps())).kind).toBe('claimed');
    expect(lock()).toEqual({ pid: 100 });

    writeFileSync(lockFile(), JSON.stringify({ pid: 8, port: 3000 }));
    let waited = 0;
    const claim = await claimInstance(deps({ isAlive: () => true, sleep: async (ms) => void (waited += ms) }));
    expect(claim.kind).toBe('claimed');
    expect(waited).toBeGreaterThanOrEqual(15_000);

    writeFileSync(lockFile(), 'garbage');
    expect((await claimInstance(deps())).kind).toBe('claimed');
  });

  it('release leaves a lock that another instance took over', async () => {
    const claim = await claimInstance(deps());
    writeFileSync(lockFile(), JSON.stringify({ pid: 200 }));
    if (claim.kind === 'claimed') claim.release();
    expect(lock()).toEqual({ pid: 200 });
  });
});

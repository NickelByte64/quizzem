import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/** Where the database and media live. `QUIZZEM_DATA_DIR` overrides the per-user default. Created if missing. */
export function dataDir(): string {
  const dir = process.env.QUIZZEM_DATA_DIR ? resolve(process.env.QUIZZEM_DATA_DIR) : defaultDataDir();
  mkdirSync(dir, { recursive: true });
  return dir;
}

function defaultDataDir(): string {
  switch (process.platform) {
    case 'win32':
      return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Quizzem');
    case 'darwin':
      return join(homedir(), 'Library', 'Application Support', 'Quizzem');
    default:
      return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'quizzem');
  }
}

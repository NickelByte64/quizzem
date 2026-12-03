import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NewShow } from '../db/repositories.js';
import { normalizeShow } from '../library/show-input.js';

/** Reads the starter show (`SHOW_FILE` or `data/show.json`), imported into an empty database. */
export function readShowFile(): NewShow {
  const file = resolve(process.env.SHOW_FILE ?? 'data/show.json');
  return normalizeShow(JSON.parse(readFileSync(file, 'utf8')));
}

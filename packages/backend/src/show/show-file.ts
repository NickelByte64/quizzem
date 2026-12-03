import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { seaAsset } from '../app/runtime.js';
import type { NewShow } from '../db/repositories.js';
import { normalizeShow } from '../library/show-input.js';

/** Reads the starter show (`SHOW_FILE`, embedded in the one-file app, or `data/show.json`), imported into an empty database. */
export function readShowFile(): NewShow {
  const embedded = process.env.SHOW_FILE ? undefined : seaAsset('show.json');
  const json = embedded?.toString('utf8') ?? readFileSync(resolve(process.env.SHOW_FILE ?? 'data/show.json'), 'utf8');
  return normalizeShow(JSON.parse(json));
}

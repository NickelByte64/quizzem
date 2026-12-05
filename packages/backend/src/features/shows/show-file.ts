import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { seaAsset } from '../../core/app/runtime.js';

/** Reads the starter show (`SHOW_FILE`, embedded in the one-file app, or `data/show.json`), imported into an empty database. */
export function readShowFile(): unknown {
  const embedded = process.env.SHOW_FILE ? undefined : seaAsset('show.json');
  const json = embedded?.toString('utf8') ?? readFileSync(resolve(process.env.SHOW_FILE ?? 'data/show.json'), 'utf8');
  return JSON.parse(json) as unknown;
}

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface ShowConfig {
  title: string;
  teams: { id: string; name: string; color: string }[];
  games: { title: string; description?: string }[];
}

export const SHOW_CONFIG = Symbol('SHOW_CONFIG');

/** Reads `SHOW_FILE` or `data/show.json` (relative to the backend folder). */
export function loadShowConfig(): ShowConfig {
  const file = resolve(process.env.SHOW_FILE ?? 'data/show.json');
  return JSON.parse(readFileSync(file, 'utf8')) as ShowConfig;
}

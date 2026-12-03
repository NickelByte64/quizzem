import type { MediaKind, MediaRef, QuestionBase, WinRule } from '@quizzem/shared';
import { ShowError } from '../show/show-error.js';

/** Small readers for untrusted config JSON (from the DB, editor or an imported file). */

export type Raw = Record<string, unknown>;

export function obj(v: unknown): Raw {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {};
}

export function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function text(v: unknown, max = 500): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export function optionalText(v: unknown, max = 500): string | undefined {
  return text(v, max) || undefined;
}

export function int(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(max, Math.max(min, n));
}

export function questionBase(raw: Raw, where: string): QuestionBase {
  const prompt = text(raw.prompt, 1000);
  const media = mediaRef(raw.media);
  if (!prompt && !media) throw new ShowError(`${where}: question needs a text or media.`);
  return { prompt, ...(media ? { media } : {}) };
}

const MEDIA_KINDS: MediaKind[] = ['image', 'audio', 'video'];

export function mediaRef(v: unknown): MediaRef | undefined {
  const r = obj(v);
  const id = text(r.id, 64);
  if (!id || !MEDIA_KINDS.includes(r.kind as MediaKind)) return undefined;
  return { id, kind: r.kind as MediaKind, ...(optionalText(r.name, 200) ? { name: optionalText(r.name, 200) } : {}) };
}

/** Default: first to a majority of the rounds (best of N), or first to 3 when unlimited. */
export function winRule(v: unknown, rounds: number | null): WinRule {
  const raw = obj(v);
  const majority = rounds ? Math.floor(rounds / 2) + 1 : 3;
  if (raw.kind === 'mostAfterAll' && rounds !== null) return { kind: 'mostAfterAll' };
  return { kind: 'firstTo', rounds: int(raw.rounds, majority, 1, rounds ?? 99) };
}

/** Seconds, 0 = no limit. */
export function timeLimit(v: unknown, fallback = 0): number {
  return int(v, fallback, 0, 600);
}

import { type QuestionBody, type QuestionType, type WinRule, questionBodySchemas } from '@quizzem/shared';
import { parseOrThrow } from '../../core/errors/app-error.js';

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

/** Checks the questions of a game with the shared schema of its type (messages say which question). */
export function questions<T extends QuestionType>(type: T, v: unknown): QuestionBody<T>[] {
  return list(v).map((q, i) => parseOrThrow(questionBodySchemas[type], q, `Question ${i + 1}`) as QuestionBody<T>);
}

/**
 * Default: first to a majority of the rounds (best of N), or first to 3 when unlimited.
 * `maxPoints`: rounds give several points (partial scoring), so `firstTo` may go up to that.
 */
export function winRule(v: unknown, rounds: number | null, maxPoints?: number): WinRule {
  const raw = obj(v);
  const majority = rounds ? Math.floor(rounds / 2) + 1 : 3;
  if (raw.kind === 'mostAfterAll' && rounds !== null) return { kind: 'mostAfterAll' };
  return { kind: 'firstTo', rounds: int(raw.rounds, majority, 1, maxPoints ?? rounds ?? 99) };
}

/** Seconds, 0 = no limit. */
export function timeLimit(v: unknown, fallback = 0): number {
  return int(v, fallback, 0, 600);
}

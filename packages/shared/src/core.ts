import { z } from 'zod';

/** Building blocks every feature schema uses. */

/** Ids of library items (questions, tasks, …). Clients may create them (the editor does, so autosave is idempotent). */
export const idSchema = z.string().regex(/^[\w-]{8,64}$/, 'invalid id');

export const MEDIA_KINDS = ['image', 'audio', 'video'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** An uploaded file, served at `/media/:id`. Broken references are dropped instead of failing. */
export const mediaRefSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(MEDIA_KINDS),
  /** Original file name, for the editor. */
  name: z.string().max(200).optional(),
});
export type MediaRef = z.infer<typeof mediaRefSchema>;

/** Trimmed text; too long is cut instead of failing (the editor limits input anyway). */
export const text = (max: number) =>
  z
    .string()
    .catch('')
    .transform((s) => s.trim().slice(0, max));

/** Like `text`, but empty → undefined. */
export const optionalText = (max: number) =>
  z
    .unknown()
    .transform((v) => (typeof v === 'string' ? v.trim().slice(0, max) : '') || undefined)
    .optional();

/** Whole number clamped to [min, max]; anything else → `fallback`. */
export const clampedInt = (fallback: number, min: number, max: number) =>
  z
    .unknown()
    .optional()
    .transform((v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback))
    .transform((n) => Math.min(max, Math.max(min, n)));

/** Labels for list paths in messages: `games.1.config.questions.0` → `Game 2: Question 1`. */
const LABELS: Record<string, string> = { teams: 'Team', games: 'Game', questions: 'Question', options: 'Option' };

/** One readable message from a Zod error (its first issue), for the editor and API errors. */
export function errorMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid input.';
  const where: string[] = [];
  issue.path.forEach((key, i) => {
    const next = issue.path[i + 1];
    if (typeof key === 'string' && typeof next === 'number' && LABELS[key]) where.push(`${LABELS[key]} ${next + 1}`);
  });
  return where.length ? `${where.join(': ')}: ${issue.message}` : issue.message;
}

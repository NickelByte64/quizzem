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

/** Problems listed in one message at most; the rest are counted. */
const MAX_LISTED = 4;

/**
 * A readable message from a Zod error, for the editor and API errors: every problem on its own line, each with
 * where it is ("Game 2: Question 3: needs a question."), so several mistakes can be fixed in one go.
 */
export function errorMessage(error: z.ZodError): string {
  const lines = [...new Set(error.issues.map(issueText))];
  if (!lines.length) return 'Invalid input.';
  const more = lines.length - MAX_LISTED;
  return [...lines.slice(0, MAX_LISTED), ...(more > 0 ? [`(and ${more} more)`] : [])].join('\n');
}

function issueText(issue: z.core.$ZodIssue): string {
  const where: string[] = [];
  issue.path.forEach((key, i) => {
    const next = issue.path[i + 1];
    if (typeof key === 'string' && typeof next === 'number' && LABELS[key]) where.push(`${LABELS[key]} ${next + 1}`);
  });
  return where.length ? `${where.join(': ')}: ${issue.message}` : issue.message;
}

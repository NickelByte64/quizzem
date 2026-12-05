import { z } from 'zod';
import { clampedInt, idSchema, mediaRefSchema, optionalText, text } from './core.js';

/**
 * Question bank (REST `/api/questions`). A question belongs to one game type and can be used in many games.
 * Inside a game config a question has no `type` (the game's type is its type).
 */

export const QUESTION_TYPES = ['buzzer', 'choice', 'estimate', 'text', 'map', 'order', 'match'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Where the memory content is shown: on the big screen, or on each player's phone. */
export const MEMORIZE_WHERE = ['screen', 'phones'] as const;
export type MemorizeWhere = (typeof MEMORIZE_WHERE)[number];
export const DEFAULT_MEMORIZE_SECONDS = 10;

/**
 * Memory stage before a question: `text` and/or a picture is shown for `seconds`, then hidden; then the question asks about it.
 */
export const memorizeSchema = z
  .object({
    text: optionalText(1000),
    media: mediaRefSchema.optional().catch(undefined),
    seconds: clampedInt(DEFAULT_MEMORIZE_SECONDS, 2, 120),
    where: z.enum(MEMORIZE_WHERE).catch('screen'),
  })
  .superRefine((m, ctx) => {
    if (!m.text && !m.media) ctx.addIssue({ code: 'custom', message: 'the memory stage needs a text or a picture.' });
    if (m.media && m.media.kind !== 'image') ctx.addIssue({ code: 'custom', message: 'the memory stage can only show a picture.' });
  });
export type Memorize = z.infer<typeof memorizeSchema>;

const base = {
  /** Missing = new question (the server creates it in the bank). */
  id: idSchema.optional().catch(undefined),
  prompt: text(1000),
  media: mediaRefSchema.optional().catch(undefined),
  /** From `/api/categories`; none = uncategorized. */
  categoryId: idSchema.optional().catch(undefined),
  /** Difficulty 1–3 (see LEVELS). */
  level: clampedInt(1, 1, 3),
  /** Optional memory stage before the question. */
  memorize: memorizeSchema.optional(),
};

const needsPrompt = <T extends { prompt: string; media?: unknown }>(q: T, ctx: z.RefinementCtx) => {
  if (!q.prompt && !q.media) ctx.addIssue({ code: 'custom', message: 'needs a text or media.' });
};

/** A number, or a string holding one. Not Number('') = 0: an empty field must not become the answer 0. */
const numberLike = z
  .unknown()
  .optional()
  .transform((v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.trim().replace(',', '.')) : NaN))
  .pipe(z.number({ error: 'the answer must be a number.' }));

/** A spot on an image, 0–1 from the left/top edge (so it works at any size). */
export const pointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export type Point = z.infer<typeof pointSchema>;

/** An item to sort or match: a text and/or a picture. Empty ones are dropped. */
const itemSchema = z.object({ text: text(200), media: mediaRefSchema.optional().catch(undefined) });
export type Item = z.infer<typeof itemSchema>;
const items = (min: number, max: number, what: string) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((list) =>
      list.map((v) => itemSchema.extend({ value: optionalText(40) }).safeParse(v)).flatMap((r) => (r.success && (r.data.text || r.data.media) ? [r.data] : [])),
    )
    .pipe(z.array(z.any()).min(min, `needs at least ${min} ${what}.`).max(max, `at most ${max} ${what}.`));

export const MAX_ORDER_ITEMS = 6;
export const MAX_MATCH_PAIRS = 8;

const filled = (item: Item) => !!(item.text || item.media);
/** Pairs for the matching game; pairs with an empty side are dropped. */
const pairs = z
  .array(z.unknown())
  .catch([])
  .transform((list) =>
    list.flatMap((v) => {
      const raw = (v && typeof v === 'object' ? v : {}) as { left?: unknown; right?: unknown };
      const left = itemSchema.safeParse(raw.left);
      const right = itemSchema.safeParse(raw.right);
      return left.success && right.success && filled(left.data) && filled(right.data) ? [{ left: left.data, right: right.data }] : [];
    }),
  )
  .pipe(
    z
      .array(z.object({ left: itemSchema, right: itemSchema }))
      .min(3, 'needs at least 3 pairs.')
      .max(MAX_MATCH_PAIRS, `at most ${MAX_MATCH_PAIRS} pairs.`),
  );

/**
 * Gradual reveal of a buzzer question's media.
 * Pictures: `zoom` (from very close), `blur`, `pixelate` over `seconds`. Audio: `reverse` (played backwards),
 * `snippets` (the host plays longer and longer parts: `steps` seconds).
 */
export const REVEAL_KINDS = ['zoom', 'blur', 'pixelate', 'reverse', 'snippets'] as const;
export type RevealKind = (typeof REVEAL_KINDS)[number];
export const PICTURE_REVEALS: readonly RevealKind[] = ['zoom', 'blur', 'pixelate'];
export const DEFAULT_SNIPPETS = [1, 3, 8];

export const revealSchema = z.object({
  kind: z.enum(REVEAL_KINDS),
  seconds: clampedInt(15, 3, 120),
  steps: z
    .array(z.unknown())
    .catch([])
    .transform((list) => list.filter((n): n is number => typeof n === 'number' && n >= 0.5 && n <= 120).slice(0, 6))
    .transform((list) => (list.length ? list : DEFAULT_SNIPPETS)),
});
export type Reveal = z.infer<typeof revealSchema>;

/** Per-type question content, as stored in game configs. */
export const questionBodySchemas = {
  buzzer: z
    .object({ ...base, answer: text(500), reveal: revealSchema.optional().catch(undefined) })
    .superRefine(needsPrompt)
    .superRefine((q, ctx) => {
      if (!q.reveal) return;
      const picture = PICTURE_REVEALS.includes(q.reveal.kind);
      if (picture && q.media?.kind !== 'image') ctx.addIssue({ code: 'custom', message: 'a picture reveal needs an image.' });
      if (!picture && q.media?.kind !== 'audio') ctx.addIssue({ code: 'custom', message: 'an audio reveal needs an audio file.' });
    }),
  choice: z
    .object({
      ...base,
      options: z
        .array(z.unknown())
        .catch([])
        .transform((list) => list.map((o) => (typeof o === 'string' ? o.trim().slice(0, 200) : '')).filter(Boolean))
        .pipe(z.array(z.string()).min(2, 'needs at least 2 options.').max(6, 'at most 6 options.')),
      correct: clampedInt(0, 0, 5),
    })
    .transform((q) => ({ ...q, correct: Math.min(q.correct, q.options.length - 1) }))
    .superRefine(needsPrompt),
  estimate: z.object({ ...base, answer: numberLike, unit: optionalText(20) }).superRefine(needsPrompt),
  text: z.object({ ...base, answer: optionalText(500) }).superRefine(needsPrompt),
  /** Map guess: `media` is the map image, `answer` the right spot on it. */
  map: z
    .object({
      ...base,
      answer: z.custom<Point>((v) => pointSchema.safeParse(v).success, { error: 'place the answer on the map.' }),
      /** Shown at reveal, e.g. "Timbuktu, Mali". */
      label: optionalText(100),
      /** Map image width / height, so distances are fair in both directions. Set by the editor. */
      aspect: z.number().min(0.1).max(10).catch(1),
    })
    .superRefine((q, ctx) => {
      if (!q.prompt) ctx.addIssue({ code: 'custom', message: 'needs a question.' });
      if (q.media?.kind !== 'image') ctx.addIssue({ code: 'custom', message: 'needs a map image.' });
    }),
  /** Order game: `items` in the right order; `value` (e.g. "1969") is shown at the reveal. */
  order: z
    .object({
      ...base,
      items: items(3, MAX_ORDER_ITEMS, 'items') as z.ZodType<(Item & { value?: string })[]>,
    })
    .superRefine((q, ctx) => {
      if (!q.prompt) ctx.addIssue({ code: 'custom', message: 'needs a question, e.g. "Oldest first".' });
    }),
  /** Matching game: pairs that belong together (e.g. head of state → country). */
  match: z.object({ ...base, pairs }).superRefine((q, ctx) => {
    if (!q.prompt) ctx.addIssue({ code: 'custom', message: 'needs a question, e.g. "Who leads which country?".' });
  }),
} satisfies Record<QuestionType, z.ZodType>;

export type QuestionBody<T extends QuestionType = QuestionType> = z.output<(typeof questionBodySchemas)[T]>;
export type BuzzerQuestion = QuestionBody<'buzzer'>;
export type ChoiceQuestion = QuestionBody<'choice'>;
export type EstimateQuestion = QuestionBody<'estimate'>;
export type TextQuestion = QuestionBody<'text'>;
export type MapQuestion = QuestionBody<'map'>;
export type OrderQuestion = QuestionBody<'order'>;
export type MatchQuestion = QuestionBody<'match'>;

/** A bank question: body + its type. */
export type Question = { [T in QuestionType]: QuestionBody<T> & { id: string; type: T } }[QuestionType];
export type QuestionInput = { [T in QuestionType]: QuestionBody<T> & { type: T } }[QuestionType];

/** What `POST/PUT /api/questions` accept. */
export const questionInputSchema = z
  .object({ type: z.enum(QUESTION_TYPES, { error: 'unknown question type.' }) })
  .loose()
  .transform((raw, ctx): QuestionInput => {
    const parsed = questionBodySchemas[raw.type].safeParse(raw);
    if (parsed.success) return { ...parsed.data, type: raw.type } as QuestionInput;
    for (const issue of parsed.error.issues) ctx.addIssue({ ...issue, code: 'custom', message: issue.message } as never);
    return z.NEVER;
  });

export interface QuestionListItem {
  id: string;
  type: QuestionType;
  prompt: string;
  hasMedia: boolean;
  categoryId?: string;
  level: number;
  updatedAt: number;
}

/** `GET /api/questions?q=&type=` */
export interface QuestionQuery {
  q?: string;
  type?: QuestionType;
  /** A category id, or `none` for uncategorized questions. */
  category?: string;
  level?: number;
}

export type QuestionDoc = Question & { updatedAt: number };

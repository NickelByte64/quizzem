import { z } from 'zod';
import { idSchema, optionalText, text } from './core.js';

/** Question categories (REST `/api/categories`) and difficulty levels. */

/** Difficulty of a question: 1 easy, 2 medium, 3 hard. A board game decides what each level is worth. */
export const LEVELS = [1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABELS: Record<Level, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
/** Board points per level unless the game sets others. */
export const DEFAULT_LEVEL_POINTS = [1, 2, 3];

const COLOR = /^#[0-9a-f]{6}$/i;
export const CATEGORY_COLOR = '#64748b';

export const categorySchema = z.object({
  /** Missing = new category. */
  id: idSchema.optional().catch(undefined),
  name: text(40),
  color: z
    .unknown()
    .optional()
    .transform((v) => (typeof v === 'string' && COLOR.test(v) ? v.toLowerCase() : CATEGORY_COLOR)),
  emoji: optionalText(8),
});

/** `POST/PUT /api/categories` */
export const categoryInputSchema = categorySchema.superRefine((c, ctx) => {
  if (!c.name) ctx.addIssue({ code: 'custom', path: ['name'], message: 'The category needs a name.' });
});

export type CategoryInput = z.output<typeof categorySchema>;
export type Category = CategoryInput & { id: string };
export type CategoryDoc = Category & { updatedAt: number };

/** Created on first start; the host can rename or delete them. Fixed ids, so the starter show can use them. */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'category-science', name: 'Science', color: '#2563eb', emoji: '🔬' },
  { id: 'category-nature', name: 'Nature', color: '#16a34a', emoji: '🌿' },
  { id: 'category-music', name: 'Music', color: '#db2777', emoji: '🎵' },
  { id: 'category-history', name: 'History', color: '#b45309', emoji: '🏛️' },
  { id: 'category-geography', name: 'Geography', color: '#0891b2', emoji: '🌍' },
  { id: 'category-sports', name: 'Sports', color: '#ea580c', emoji: '⚽' },
  { id: 'category-film', name: 'Film & TV', color: '#9333ea', emoji: '🎬' },
  { id: 'category-food', name: 'Food & Drink', color: '#ca8a04', emoji: '🍕' },
  { id: 'category-general', name: 'General knowledge', color: '#64748b', emoji: '💡' },
];

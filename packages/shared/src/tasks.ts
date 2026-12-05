import { z } from 'zod';
import { clampedInt, idSchema, text } from './core.js';

/** Physical tasks (REST `/api/tasks`): played away from the phones, reusable in many games. */

export const TIMER_MODES = ['none', 'stopwatch', 'countdown'] as const;
export type TimerMode = (typeof TIMER_MODES)[number];

export const taskSchema = z.object({
  /** Missing = new task (the server creates it). */
  id: idSchema.optional().catch(undefined),
  title: text(100),
  /** Shown on the screen. */
  instructions: text(2000),
  timer: z.enum(TIMER_MODES).catch('none'),
  /** Countdown length. */
  seconds: clampedInt(60, 1, 3600),
});

export type TaskInput = z.output<typeof taskSchema>;
export type Task = TaskInput & { id: string };
export type TaskDoc = Task & { updatedAt: number };

/** `POST/PUT /api/tasks` */
export const taskInputSchema = taskSchema.superRefine((t, ctx) => {
  if (!t.title) ctx.addIssue({ code: 'custom', path: ['title'], message: 'The task needs a name.' });
});

export interface TaskListItem {
  id: string;
  title: string;
  timer: TimerMode;
  updatedAt: number;
}

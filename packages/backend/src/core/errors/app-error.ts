import { errorMessage } from '@quizzem/shared';
import type { z } from 'zod';

/** A rule was broken (invalid input, command not allowed now, …). The message is shown to the user: 400 over REST, `error` over WebSocket. */
export class AppError extends Error {}

/** Parses with a shared Zod schema; throws AppError with a readable message (prefixed with `where`). */
export function parseOrThrow<S extends z.ZodType>(schema: S, raw: unknown, where?: string): z.output<S> {
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  const message = errorMessage(result.error);
  throw new AppError(where ? `${where}: ${message}` : message);
}

/** Runs `fn`; prefixes AppError messages with `where`. */
export function within<T>(where: string, fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof AppError) throw new AppError(`${where}: ${err.message}`);
    throw err;
  }
}

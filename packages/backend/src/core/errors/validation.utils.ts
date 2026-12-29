import { type ValidationError } from 'class-validator';

/**
 * The first failed constraint, with the dotted path to its field
 * (e.g. `body.items.0.mediaId`), descending into nested errors.
 */
function firstError(
  errors: ValidationError[],
  prefix?: string,
): { path: string; message: string } {
  const error = errors[0];
  const path = prefix ? `${prefix}.${error.property}` : error.property;

  if (error.children?.length) return firstError(error.children, path);

  const message = Object.values(error.constraints ?? {})[0] ?? 'is invalid';
  return { path, message };
}

export const ValidationUtils = { firstError };

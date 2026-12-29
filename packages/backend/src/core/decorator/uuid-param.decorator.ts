import { Param, ParseUUIDPipe } from '@nestjs/common';
import { QuizzemErrors } from '~/core/errors/quizzem-errors.js';

/**
 * A route parameter that must be a UUID. Anything else is answered with a 400
 * `VALIDATION_FAILED` for that parameter, before it can reach the database.
 *
 * @example get(@UuidParam('id') id: UUID)
 */
export const UuidParam = (name: string): ParameterDecorator =>
  Param(
    name,
    new ParseUUIDPipe({
      exceptionFactory: () =>
        QuizzemErrors.invalid(`${name} must be a UUID.`, name),
    }),
  );

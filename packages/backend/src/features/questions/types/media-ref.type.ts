import { type UUID } from 'node:crypto';

/**
 * A media id the request refers to, with the field to report if it is unusable.
 */
export interface MediaRef {
  id: UUID;
  field: string;
}

import { type UUID } from 'node:crypto';
import { type MediaKind } from '~/features/questions/model/enums/media-kinds.enum.js';

export class QuestionMediaModel {
  id: UUID;
  kind: MediaKind;
  /** Original file name, for the editor. */
  name: string | null;
}

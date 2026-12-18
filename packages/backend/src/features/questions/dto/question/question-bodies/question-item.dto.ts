import { type UUID } from 'node:crypto';

export class QuestionItemDto {
  // Required unless `mediaId` is set.
  text: string | null;
  mediaId: UUID | null;
}

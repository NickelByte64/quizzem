import { QuizzemDto } from '~/core/dto/quizzem.dto.js';
import { type MediaKind } from '~/features/questions/model/enums/media-kinds.enum.js';
import { type MediaStatus } from '~/features/questions/model/enums/media-status.enum.js';

/**
 * Metadata of a media file. The file itself lives in object storage under a key
 * derived from `id`; nothing about its location is stored here.
 */
export class QuestionMediaDto extends QuizzemDto {
  kind: MediaKind;
  status: MediaStatus;
  mimeType: string;
  sizeBytes: number;
  // Original file name, for the editor.
  name: string | null;
}

import { QuestionPointDto } from '~/features/questions/dto/question/question-bodies/question-point.dto.js';

export class MapBodyDto {
  answer: QuestionPointDto;
  // Shown at reveal, e.g. "Timbuktu, Mali".
  label: string | null;
  // Map width / height.
  aspect: number;
}

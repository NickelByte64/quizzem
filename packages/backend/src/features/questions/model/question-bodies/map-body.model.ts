import { QuestionPointModel } from '~/features/questions/model/question-point.model.js';

export class MapBodyModel {
  answer: QuestionPointModel; // { x, y } between 0 and 1
  label: string | null; // shown at reveal, e.g. "Timbuktu, Mali"
  aspect: number; // map width / height
}

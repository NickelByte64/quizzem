import { RevealKind } from '~/features/questions/model/enums/reveal-kind.enum.js';

export class QuestionRevealModel {
  kind: RevealKind;
  seconds: number;
  steps: number[]; // used only by RevealKind.SNIPPETS
}

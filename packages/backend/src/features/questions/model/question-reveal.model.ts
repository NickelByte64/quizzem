import { RevealKind } from '~/features/questions/enums/reveal-kind.enum.js';

export class QuestionRevealModel {
  kind: RevealKind;
  seconds: number;
  steps: number[]; // used only by RevealKind.SNIPPETS
}

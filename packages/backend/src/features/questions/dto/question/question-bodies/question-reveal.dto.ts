import { type RevealKind } from '~/features/questions/model/enums/reveal-kind.enum.js';

export class QuestionRevealDto {
  kind: RevealKind;
  seconds: number;
  // Used only by RevealKind.SNIPPETS.
  steps: number[];
}

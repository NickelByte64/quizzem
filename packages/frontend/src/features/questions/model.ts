import type { QuestionBody, QuestionType } from "@quizzem/shared";
import { newId } from "@/core/api/ids";

export const QUESTION_LABELS: Record<QuestionType, string> = {
  buzzer: "Buzzer quiz",
  choice: "Multiple choice",
  estimate: "Estimate",
  text: "Free text",
};

/** A new, empty question with its library id. */
export function blankQuestion<T extends QuestionType>(type: T): QuestionBody<T> {
  const blanks: { [K in QuestionType]: QuestionBody<K> } = {
    buzzer: { id: newId(), prompt: "", answer: "" },
    choice: { id: newId(), prompt: "", options: ["", ""], correct: 0 },
    estimate: { id: newId(), prompt: "", answer: NaN, unit: undefined },
    text: { id: newId(), prompt: "", answer: undefined },
  };
  return blanks[type];
}

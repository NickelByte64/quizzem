import type { QuestionBody, QuestionType } from "@quizzem/shared";
import { newId } from "@/core/api/ids";

export const QUESTION_LABELS: Record<QuestionType, string> = {
  buzzer: "Buzzer quiz",
  choice: "Multiple choice",
  estimate: "Estimate",
  text: "Free text",
  map: "Map guess",
  order: "Order game",
  match: "Matching game",
};

/** A new, empty question with its library id. */
export function blankQuestion<T extends QuestionType>(type: T, meta: { categoryId?: string; level?: number } = {}): QuestionBody<T> {
  const blanks: { [K in QuestionType]: QuestionBody<K> } = {
    buzzer: { id: newId(), prompt: "", answer: "", level: 1 },
    choice: { id: newId(), prompt: "", options: ["", ""], correct: 0, level: 1 },
    estimate: { id: newId(), prompt: "", answer: NaN, unit: undefined, level: 1 },
    text: { id: newId(), prompt: "", answer: undefined, level: 1 },
    // No answer spot yet (outside the map): the editor asks to place it.
    map: { id: newId(), prompt: "", answer: { x: -1, y: -1 }, label: undefined, aspect: 1, level: 1 },
    order: { id: newId(), prompt: "", items: [{ text: "" }, { text: "" }, { text: "" }], level: 1 },
    match: { id: newId(), prompt: "", pairs: [0, 1, 2].map(() => ({ left: { text: "" }, right: { text: "" } })), level: 1 },
  };
  return { ...blanks[type], ...meta };
}

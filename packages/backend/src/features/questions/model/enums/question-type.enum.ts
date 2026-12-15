export const QUESTION_TYPES = {
  BUZZER: 'BUZZER',
  CHOICE: 'CHOICE',
  ESTIMATE: 'ESTIMATE',
  TEXT: 'TEXT',
  MAP: 'MAP',
  ORDER: 'ORDER',
  MATCH: 'MATCH',
} as const;
export type QuestionType = (typeof QUESTION_TYPES)[keyof typeof QUESTION_TYPES];

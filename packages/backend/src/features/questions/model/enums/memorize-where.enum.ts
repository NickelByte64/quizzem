export const MEMORIZE_WHERE = {
  SCREEN: 'SCREEN',
  PHONES: 'PHONES',
} as const;
export type MemorizeWhere =
  (typeof MEMORIZE_WHERE)[keyof typeof MEMORIZE_WHERE];

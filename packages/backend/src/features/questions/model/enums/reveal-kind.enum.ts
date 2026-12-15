export const REVEAL_KINDS = {
  ZOOM: 'ZOOM',
  BLUR: 'BLUR',
  PIXELATE: 'PIXELATE',
  REVERSE: 'REVERSE',
  SNIPPETS: 'SNIPPETS',
} as const;
export type RevealKind = (typeof REVEAL_KINDS)[keyof typeof REVEAL_KINDS];

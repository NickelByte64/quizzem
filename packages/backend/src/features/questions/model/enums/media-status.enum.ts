export const MEDIA_STATUSES = {
  /** Row created and upload URL handed out; the file may not be in storage yet. */
  PENDING: 'PENDING',
  /** Upload confirmed; questions may reference it. */
  READY: 'READY',
} as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[keyof typeof MEDIA_STATUSES];

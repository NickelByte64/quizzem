export const SessionsConstants = {
  table: 'sessions',
  // session expires after 30 days
  sessionTTL: 30 * 24 * 60 * 60 * 1000,
  cookieSessionName: 'sesh',
} as const;

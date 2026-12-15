export class SessionConstants {
  // session expires after 30 days
  static readonly sessionTTL: number = 30 * 24 * 60 * 60 * 1000;
  static readonly cookieSessionName: string = 'sesh';
}

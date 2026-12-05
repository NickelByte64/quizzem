import type { NextFunction, Request, Response } from 'express';
import { isIP } from 'node:net';
import { hostname } from 'node:os';

/** Names home routers and systems give devices on the local network. */
const LOCAL_SUFFIXES = ['.local', '.lan', '.home', '.internal', '.localhost', '.home.arpa', '.fritz.box', '.speedport.ip'];

/**
 * Whether a `Host` header names this machine on the local network: an IP address, localhost, a name without dots
 * ("laptop") or with a home-network suffix, or a name from `QUIZZEM_HOSTS` (comma-separated).
 * A web page elsewhere could otherwise point its own domain at this laptop (DNS rebinding) and talk to Quizzem.
 */
export function isLocalHost(host: string | undefined): boolean {
  const name = hostnameOf(host);
  if (!name) return false;
  if (name === 'localhost' || isIP(name) || !name.includes('.')) return true;
  if (LOCAL_SUFFIXES.some((suffix) => name.endsWith(suffix))) return true;
  if (name === hostname().toLowerCase()) return true;
  return (process.env.QUIZZEM_HOSTS ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .includes(name);
}

/**
 * The live show's WebSocket only for Quizzem's own pages: a browser always sends `Origin`, and it must be the
 * address the page was loaded from. (No `Origin`: not a browser, e.g. a test script; those can't be stopped this way.)
 */
export function isOwnOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!isLocalHost(host)) return false;
  if (!origin) return true;
  try {
    return new URL(origin).host.toLowerCase() === host!.toLowerCase();
  } catch {
    return false;
  }
}

/** Express middleware: requests for other host names get 421. */
export function localHostsOnly(req: Request, res: Response, next: NextFunction): void {
  if (isLocalHost(req.headers.host)) return next();
  res.status(421).type('text/plain').send('Unknown host name. Open Quizzem by its IP address or as localhost (or add the name to QUIZZEM_HOSTS).');
}

function hostnameOf(host: string | undefined): string | undefined {
  if (!host) return undefined;
  try {
    return new URL(`http://${host}`).hostname
      .toLowerCase()
      .replace(/^\[|\]$/g, '')
      .replace(/\.$/, '');
  } catch {
    return undefined;
  }
}

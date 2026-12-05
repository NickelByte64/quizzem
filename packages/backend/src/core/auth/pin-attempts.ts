import { createHash, timingSafeEqual } from 'node:crypto';
import { hostPin } from './host-pin.js';

/** Different wrong PINs an address may try before it is locked out. */
export const FREE_ATTEMPTS = 5;
const FIRST_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;

interface Attempts {
  /** Wrong PINs tried: the same wrong PIN again (a stale saved one, sent by every request) counts once. */
  wrong: Set<string>;
  lockedUntil: number;
}

/** Per client address. Gone after a correct PIN; small in practice (one entry per guessing device). */
const attempts = new Map<string, Attempts>();

export type PinCheck = { ok: true } | { ok: false; message: string; locked: boolean };

/**
 * Checks a host PIN from `address` (the socket's remote address: headers could be faked).
 * Brute force needs many different guesses: after FREE_ATTEMPTS of them the address is locked out,
 * for 30 s, then twice as long with each further wrong PIN (up to 15 min). While locked even the right PIN is refused.
 * (Behind the dev proxy all clients share one address; the packaged app sees each device.)
 */
export function checkHostPin(address: string | undefined, pin: unknown, now = Date.now()): PinCheck {
  const key = normalize(address);
  const entry = attempts.get(key);
  if (entry && entry.lockedUntil > now) return locked(entry, now);
  if (typeof pin === 'string' && samePin(pin, hostPin())) {
    attempts.delete(key);
    return { ok: true };
  }
  if (typeof pin !== 'string' || !pin) return { ok: false, message: 'Wrong PIN.', locked: false };
  const next = entry ?? { wrong: new Set<string>(), lockedUntil: 0 };
  attempts.set(key, next);
  if (!next.wrong.has(pin)) {
    next.wrong.add(pin);
    const over = next.wrong.size - FREE_ATTEMPTS;
    if (over >= 0) {
      next.lockedUntil = now + Math.min(FIRST_LOCK_MS * 2 ** over, MAX_LOCK_MS);
      return locked(next, now);
    }
  }
  return { ok: false, message: 'Wrong PIN.', locked: false };
}

/** The host's own computer (also: every client behind the dev proxy). */
export function isLoopback(address: string | undefined): boolean {
  return ['127.0.0.1', '::1'].includes(normalize(address));
}

/** For tests. */
export function resetPinAttempts(): void {
  attempts.clear();
}

function locked(entry: Attempts, now: number): PinCheck {
  const seconds = Math.ceil((entry.lockedUntil - now) / 1000);
  return { ok: false, locked: true, message: `Too many wrong PINs. Try again in ${seconds} s.` };
}

/** Same time whether the PINs match or not (and whatever their lengths). Doesn't count as a guess. */
export function samePin(a: string, b: string): boolean {
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** `::ffff:192.168.1.5` and `192.168.1.5` are the same device. */
function normalize(address: string | undefined): string {
  return (address ?? 'unknown').replace(/^::ffff:/, '');
}

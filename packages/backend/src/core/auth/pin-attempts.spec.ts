import { FREE_ATTEMPTS, checkHostPin, isLoopback, resetPinAttempts } from './pin-attempts.js';

describe('host PIN guessing', () => {
  const ip = '192.168.1.50';
  beforeEach(() => {
    process.env.HOST_PIN = '482913';
    resetPinAttempts();
  });
  afterEach(() => delete process.env.HOST_PIN);

  const guess = (n: number, now: number, address = ip) => checkHostPin(address, String(100000 + n), now);

  it('accepts the right PIN and refuses wrong or missing ones', () => {
    expect(checkHostPin(ip, '482913')).toEqual({ ok: true });
    expect(checkHostPin(ip, '482914')).toMatchObject({ ok: false, locked: false, message: 'Wrong PIN.' });
    expect(checkHostPin(ip, undefined)).toMatchObject({ ok: false, locked: false });
    expect(checkHostPin(ip, 482913)).toMatchObject({ ok: false });
  });

  it('locks an address out after a few different wrong PINs, then longer each time; even the right PIN waits', () => {
    for (let n = 1; n < FREE_ATTEMPTS; n++) expect(guess(n, 0)).toMatchObject({ locked: false });
    expect(guess(FREE_ATTEMPTS, 0)).toMatchObject({ locked: true, message: 'Too many wrong PINs. Try again in 30 s.' });
    expect(checkHostPin(ip, '482913', 10_000)).toMatchObject({ ok: false, message: 'Too many wrong PINs. Try again in 20 s.' });
    // Another device is not affected; IPv4-mapped IPv6 is the same device.
    expect(guess(99, 10_000, '192.168.1.51')).toMatchObject({ locked: false });
    expect(checkHostPin(`::ffff:${ip}`, '482913', 10_000)).toMatchObject({ locked: true });
    // After the lock: the next wrong PIN locks for twice as long.
    expect(guess(FREE_ATTEMPTS + 1, 30_000)).toMatchObject({ locked: true, message: 'Too many wrong PINs. Try again in 60 s.' });
    // The right PIN after the lock clears everything.
    expect(checkHostPin(ip, '482913', 90_000)).toEqual({ ok: true });
    expect(guess(1, 90_000)).toMatchObject({ locked: false });
  });

  it('the same wrong PIN again (a stale saved one, sent by every request) counts once', () => {
    for (let i = 0; i < 20; i++) expect(checkHostPin(ip, '111111', i)).toMatchObject({ locked: false });
  });

  it('caps the lockout at 15 minutes', () => {
    let now = 0;
    let last = checkHostPin(ip, 'x');
    for (let n = 1; n <= 20; n++) {
      last = guess(n, now);
      if (last.ok === false && last.locked) now += 16 * 60_000; // wait out any lock
    }
    expect(last).toMatchObject({ locked: true, message: 'Too many wrong PINs. Try again in 900 s.' });
  });
});

describe('loopback', () => {
  it("knows the host's own computer in IPv4, IPv6 and mapped form", () => {
    expect(['127.0.0.1', '::1', '::ffff:127.0.0.1'].map(isLoopback)).toEqual([true, true, true]);
    expect(['192.168.1.5', '::ffff:192.168.1.5', undefined].map(isLoopback)).toEqual([false, false, false]);
  });
});

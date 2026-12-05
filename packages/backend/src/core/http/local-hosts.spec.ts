import { hostname } from 'node:os';
import { isLocalHost, isOwnOrigin } from './local-hosts.js';

describe('local host names', () => {
  afterEach(() => delete process.env.QUIZZEM_HOSTS);

  it('accepts addresses and names on the home network', () => {
    const ok = ['localhost:3000', '127.0.0.1', '[::1]:3000', '192.168.178.24:5173', 'laptop:3000', 'laptop.fritz.box', 'quiz.local', `${hostname()}.`];
    expect(ok.filter((h) => !isLocalHost(h))).toEqual([]);
  });

  it('refuses public domain names (DNS rebinding) unless listed', () => {
    expect(isLocalHost('evil.example.com')).toBe(false);
    expect(isLocalHost(undefined)).toBe(false);
    process.env.QUIZZEM_HOSTS = 'quiz.example.com, other.example';
    expect(isLocalHost('quiz.example.com:3000')).toBe(true);
  });

  it("lets only the app's own pages open the WebSocket", () => {
    expect(isOwnOrigin('http://192.168.178.24:3000', '192.168.178.24:3000')).toBe(true);
    expect(isOwnOrigin(undefined, 'localhost:3000')).toBe(true);
    expect(isOwnOrigin('https://evil.example.com', 'localhost:3000')).toBe(false);
    expect(isOwnOrigin('http://localhost:8080', 'localhost:3000')).toBe(false);
    expect(isOwnOrigin('http://evil.example.com', 'evil.example.com')).toBe(false);
    expect(isOwnOrigin('null', 'localhost:3000')).toBe(false);
  });
});

import { randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from '../db/data-dir.js';

let cached: string | undefined;

/**
 * Host login for now (accounts → step 09). `HOST_PIN` wins; otherwise a random 4-digit PIN
 * is created on first start and kept in `<dataDir>/config.json`.
 */
export function hostPin(): string {
  if (process.env.HOST_PIN) return process.env.HOST_PIN;
  cached ??= storedPin();
  return cached;
}

function storedPin(): string {
  const file = join(dataDir(), 'config.json');
  let config: { hostPin?: unknown } = {};
  if (existsSync(file)) {
    try {
      config = JSON.parse(readFileSync(file, 'utf8')) as typeof config;
    } catch {
      // Broken file: write a new one below.
    }
  }
  if (typeof config.hostPin === 'string' && config.hostPin) return config.hostPin;
  const pin = String(randomInt(1000, 10000));
  writeFileSync(file, JSON.stringify({ ...config, hostPin: pin }, null, 2));
  return pin;
}

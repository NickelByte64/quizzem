import { appendFileSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ConsoleLogger } from '@nestjs/common';
import { dataDir } from '../db/data-dir.js';

/** Kept below about 1 MB: on start a bigger log moves to `quizzem.log.old` (replacing the older one). */
const MAX_LOG_BYTES = 1_000_000;

/** `<dataDir>/quizzem.log`: errors and warnings survive the console window of the packaged app. */
export function logFile(): string {
  return join(dataDir(), 'quizzem.log');
}

/** Console logging as usual, plus errors and warnings (with time and stack) appended to the log file. */
export class FileLogger extends ConsoleLogger {
  private readonly file = logFile();

  constructor() {
    super();
    try {
      if (statSync(this.file).size > MAX_LOG_BYTES) renameSync(this.file, `${this.file}.old`);
    } catch {
      // No log yet.
    }
  }

  override error(message: unknown, ...rest: unknown[]): void {
    super.error(message, ...(rest as [string]));
    this.write('ERROR', message, rest);
  }

  override fatal(message: unknown, ...rest: unknown[]): void {
    super.fatal(message, ...(rest as [string]));
    this.write('FATAL', message, rest);
  }

  override warn(message: unknown, ...rest: unknown[]): void {
    super.warn(message, ...(rest as [string]));
    this.write('WARN', message, rest);
  }

  private write(level: string, message: unknown, rest: unknown[]): void {
    const parts = [message, ...rest].map((part) =>
      part instanceof Error ? (part.stack ?? part.message) : typeof part === 'string' ? part : JSON.stringify(part),
    );
    try {
      appendFileSync(this.file, `${new Date().toISOString()} ${level} ${parts.join(' | ')}\n`);
    } catch {
      // Disk full or read-only: the console still has it.
    }
  }
}

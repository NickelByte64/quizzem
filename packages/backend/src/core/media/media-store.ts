import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import { Injectable, PayloadTooLargeException } from '@nestjs/common';
import { dataDir } from '../db/data-dir.js';

/** A request stream or a list of buffers. */
export type Chunks = AsyncIterable<Uint8Array> | Iterable<Uint8Array>;

export interface StoredFile {
  /** Name in the store: `<sha256>.<ext>`. */
  file: string;
  hash: string;
  size: number;
}

/** Where uploaded files live. Abstract so a hosted version (09) can use S3 instead. */
export abstract class MediaStore {
  /** Stores a stream; rejects with 413 past `maxBytes`. The same content is stored once. */
  abstract save(data: Chunks, ext: string, maxBytes: number): Promise<StoredFile>;
  abstract read(file: string): Promise<Buffer>;
  /** Path on disk, for range-request serving. */
  abstract localPath(file: string): string;
}

/** `<dataDir>/media/<sha256>.<ext>` */
@Injectable()
export class DiskMediaStore extends MediaStore {
  private readonly dir: string;

  constructor() {
    super();
    this.dir = join(dataDir(), 'media');
    mkdirSync(this.dir, { recursive: true });
  }

  async save(data: Chunks, ext: string, maxBytes: number): Promise<StoredFile> {
    const tmp = join(this.dir, `.upload-${randomUUID()}`);
    const hash = createHash('sha256');
    const out = createWriteStream(tmp);
    let size = 0;
    try {
      for await (const chunk of data) {
        size += chunk.length;
        if (size > maxBytes) throw new PayloadTooLargeException(`Files can be at most ${Math.round(maxBytes / 1e6)} MB.`);
        hash.update(chunk);
        if (!out.write(chunk)) await new Promise<void>((r) => out.once('drain', () => r()));
      }
      out.end();
      await finished(out);
    } catch (err) {
      out.destroy();
      await rm(tmp, { force: true });
      throw err;
    }
    const digest = hash.digest('hex');
    const file = `${digest}.${ext}`;
    if (existsSync(this.localPath(file))) await rm(tmp, { force: true });
    else await rename(tmp, this.localPath(file));
    return { file, hash: digest, size };
  }

  async read(file: string): Promise<Buffer> {
    return readFile(this.localPath(file));
  }

  localPath(file: string): string {
    // Names come from our own hashes; refuse anything else.
    if (!/^[0-9a-f]{64}\.[a-z0-9]{1,8}$/.test(file)) throw new Error(`Bad media file name ${file}`);
    return join(this.dir, file);
  }
}

import { PayloadTooLargeException } from '@nestjs/common';
import type { Request } from 'express';

/** Reads a raw request body (file uploads), at most `max` bytes. */
export async function readBody(req: Request, max: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > max) throw new PayloadTooLargeException('The file is too big.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

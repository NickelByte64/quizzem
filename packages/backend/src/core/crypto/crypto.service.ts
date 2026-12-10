import { Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';

@Injectable()
export class CryptoService {
  private readonly saltRounds: number = 10;

  async encrypt(input: string): Promise<string> {
    return await bcrypt.hash(input, this.saltRounds);
  }

  async compare(input: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(input, hash);
  }

  generateRandomString(
    bytes: number = 32,
    encoding: BufferEncoding = 'base64url',
  ): string {
    return randomBytes(bytes).toString(encoding);
  }

  /**
   * Generates a random sha256 hash of 16 random bytes
   */
  generateRandomHash(input: string): string {
    return createHash('sha256').update(input).digest('hex');
  }
}

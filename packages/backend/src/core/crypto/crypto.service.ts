import { Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';

@Injectable()
export class CryptoService {
  private readonly saltRounds: number = 10;

  async encrypt(input: string): Promise<string> {
    return await bcrypt.hash(input, this.saltRounds);
  }

  async compare(input: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(input, hash);
  }
}

import { Module } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';

@Module({
  providers: [CryptoService],
  exports: [CryptoService],
})
export class CryptoModule {}

import { Global, Module } from '@nestjs/common';
import { AuthContextService } from '~/features/auth-context/auth-context.service.js';

@Global()
@Module({
  providers: [AuthContextService],
  exports: [AuthContextService],
})
export class AuthContextModule {}

import { Global, Module } from '@nestjs/common';
import { ErrorsService } from '~/core/errors/errors.service.js';

@Global()
@Module({
  providers: [ErrorsService],
  exports: [ErrorsService],
})
export class ErrorsModule {}

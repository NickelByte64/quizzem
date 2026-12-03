import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';
import { EnvConfigService } from 'src/core/config/env-config/env-config.service';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: resolve(
        __dirname,
        '../../../../../..',
        `.env.${process.env.NODE_ENV ?? 'development'}`,
      ),
    }),
  ],
  providers: [EnvConfigService],
  exports: [EnvConfigService],
})
export class EnvConfigModule {}

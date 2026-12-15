import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { ConfigUtils } from '~/core/config/config.utils.js';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ConfigUtils.determineEnvFilePaths(),
      validate: (env) => ConfigUtils.validate(env),
    }),
  ],
})
export class ConfigModule {}

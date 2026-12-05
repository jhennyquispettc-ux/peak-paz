import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppConfig } from '../../config/app.config.js';
import { Environment } from '../enums/environment.enum.js';
import { ErrorReporter } from './error-reporter.js';
import {
  GENERAL_LIMIT,
  generalBucketKey,
  rateLimitMessage,
} from './rate-limits.js';
import { SecurityEvents } from './security-events.service.js';
import {
  silentSink,
  StructuredLogger,
  stdoutSink,
} from './structured-logger.js';

@Global()
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        throttlers: [GENERAL_LIMIT],
        skipIf: () => !config.security.rateLimitEnabled,
        generateKey: generalBucketKey,
        errorMessage: rateLimitMessage,
      }),
    }),
  ],
  providers: [
    {
      provide: StructuredLogger,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        new StructuredLogger(
          config.nodeEnv === Environment.TEST ? silentSink : stdoutSink,
        ),
    },
    ErrorReporter,
    SecurityEvents,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
  exports: [SecurityEvents],
})
export class SecurityModule {}

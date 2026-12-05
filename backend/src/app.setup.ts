import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { ValidationFailedException } from './common/exceptions/validation-failed.exception.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { SecurityEvents } from './common/security/security-events.service.js';
import { AppConfig } from './config/app.config.js';

export function configureApp(app: INestApplication, apiPrefix: string): void {
  const config = app.get(AppConfig);
  const release = process.env.RENDER_GIT_COMMIT;

  const server = app.getHttpAdapter().getInstance() as {
    set: (name: string, value: unknown) => void;
  };
  server.set('trust proxy', config.security.trustProxyHops);

  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction ? undefined : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors({
    origin: config.security.corsOrigins,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept-Language'],
    exposedHeaders: ['Retry-After', 'X-Release'],
    maxAge: 600,
  });

  if (release) {
    app.use((_req: Request, res: Response, next: NextFunction) => {
      res.setHeader('X-Release', release);
      next();
    });
  }
  app.setGlobalPrefix(apiPrefix);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) => new ValidationFailedException(errors),
    }),
  );
  app.useGlobalFilters(
    new HttpExceptionFilter(config.mail.publicWebUrl, app.get(SecurityEvents)),
  );
}

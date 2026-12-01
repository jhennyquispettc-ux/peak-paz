import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

export function configureApp(app: INestApplication, apiPrefix: string): void {
  const release = process.env.RENDER_GIT_COMMIT;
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
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
}

import { Injectable, Logger } from '@nestjs/common';
import type { AppLogger } from '../application/ports/app-logger.port.js';

@Injectable()
export class NestAppLogger implements AppLogger {
  private readonly logger = new Logger('Application');

  log(message: string): void {
    this.logger.log(message);
  }

  error(message: string, stack?: string): void {
    this.logger.error(message, stack);
  }
}

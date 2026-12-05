import { Injectable, Logger } from '@nestjs/common';
import type { AppLogger } from '../application/ports/app-logger.port.js';

@Injectable()
export class NestAppLogger implements AppLogger {
  private readonly logger = new Logger();

  log(message: string, context: string): void {
    this.logger.log(message, context);
  }

  warn(message: string, context: string): void {
    this.logger.warn(message, context);
  }

  error(message: string, context: string, stack?: string): void {
    this.logger.error(message, stack, context);
  }
}

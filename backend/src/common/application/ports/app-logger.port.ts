export interface AppLogger {
  log(message: string, context: string): void;
  warn(message: string, context: string): void;
  error(message: string, context: string, stack?: string): void;
}

export const APP_LOGGER = Symbol('APP_LOGGER');

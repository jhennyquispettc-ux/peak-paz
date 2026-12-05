export interface AppLogger {
  log(message: string): void;
  error(message: string, stack?: string): void;
}

export const APP_LOGGER = Symbol('APP_LOGGER');

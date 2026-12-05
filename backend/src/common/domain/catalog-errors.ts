import { DomainError } from './domain-error.js';

export class RouteNotFoundError extends DomainError {
  constructor() {
    super('ROUTE_NOT_FOUND', 'Route not found.');
  }
}

export class StartTimeOutsideWindowError extends DomainError {
  constructor(from: string, to: string) {
    super(
      'START_TIME_OUTSIDE_WINDOW',
      `The start time must be between ${from} and ${to}.`,
    );
  }
}

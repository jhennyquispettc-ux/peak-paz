import { DomainError } from './domain-error.js';

export class AgencyNotFoundError extends DomainError {
  constructor() {
    super('AGENCY_NOT_FOUND', 'Agency not found.');
  }
}

export class GuideNotFoundError extends DomainError {
  constructor() {
    super('GUIDE_NOT_FOUND', 'Guide profile not found.');
  }
}

export class ProviderNotApprovedError extends DomainError {
  constructor() {
    super(
      'PROVIDER_NOT_APPROVED',
      'The account must be approved by an admin first.',
    );
  }
}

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

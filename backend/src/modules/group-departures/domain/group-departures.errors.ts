import { DomainError } from '../../../common/domain/domain-error.js';

export class DepartureNotFoundError extends DomainError {
  constructor() {
    super('DEPARTURE_NOT_FOUND', 'Group departure not found.');
  }
}

export class DepartureClosedError extends DomainError {
  constructor() {
    super('DEPARTURE_CLOSED', 'This departure no longer accepts sign ups.');
  }
}

export class NotEnoughSeatsError extends DomainError {
  constructor(left: number) {
    super('NOT_ENOUGH_SEATS', `Only ${left} seats are left in this departure.`);
  }
}

export class AlreadyJoinedError extends DomainError {
  constructor() {
    super(
      'ALREADY_JOINED',
      'You already have an open booking in this departure.',
    );
  }
}

export class PriceBelowMinimumError extends DomainError {
  constructor(minimum: number) {
    super(
      'PRICE_BELOW_MINIMUM',
      `The price per person must be at least ${minimum} for this route.`,
    );
  }
}

export class InvalidGroupSizeError extends DomainError {
  constructor(message: string) {
    super('INVALID_GROUP_SIZE', message);
  }
}

export class AgencyDocumentsExpiredError extends DomainError {
  constructor() {
    super(
      'AGENCY_DOCUMENTS_EXPIRED',
      'Renew the agency documents to publish new departures.',
    );
  }
}

export class DepartureTooSoonError extends DomainError {
  constructor(hours: number) {
    super(
      'DEPARTURE_TOO_SOON',
      `A departure must be published more than ${hours} hours before it starts.`,
    );
  }
}

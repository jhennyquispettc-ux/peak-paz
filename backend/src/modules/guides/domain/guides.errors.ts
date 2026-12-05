import { DomainError } from '../../../common/domain/domain-error.js';

export class GuideNotFoundError extends DomainError {
  constructor() {
    super('GUIDE_NOT_FOUND', 'Guide profile not found.');
  }
}

export class GuideRouteNotFoundError extends DomainError {
  constructor() {
    super('GUIDE_ROUTE_NOT_FOUND', 'Route request not found.');
  }
}

export class GuideRouteAlreadyRequestedError extends DomainError {
  constructor() {
    super(
      'GUIDE_ROUTE_ALREADY_REQUESTED',
      'This route was already requested or approved.',
    );
  }
}

export class InvalidTimeRangeError extends DomainError {
  constructor() {
    super('INVALID_TIME_RANGE', 'Each window must start before it ends.');
  }
}

export class OverlappingSlotsError extends DomainError {
  constructor() {
    super('OVERLAPPING_SLOTS', 'Two windows of the same day overlap.');
  }
}

export class DateInPastError extends DomainError {
  constructor(message = 'The date has already passed.') {
    super('DATE_IN_PAST', message);
  }
}

export class InvalidDateRangeError extends DomainError {
  constructor() {
    super('INVALID_DATE_RANGE', 'The commitment must start before it ends.');
  }
}

export class CommitmentOverlapsBookingError extends DomainError {
  constructor() {
    super(
      'COMMITMENT_OVERLAPS_BOOKING',
      'This commitment clashes with a booking you already accepted on Peak Paz.',
    );
  }
}

export class AvailableDateNotFoundError extends DomainError {
  constructor() {
    super('AVAILABLE_DATE_NOT_FOUND', 'Available date not found.');
  }
}

export class CommitmentNotFoundError extends DomainError {
  constructor() {
    super('COMMITMENT_NOT_FOUND', 'Commitment not found.');
  }
}

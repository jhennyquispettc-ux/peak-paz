import { DomainError } from '../../../common/domain/domain-error.js';

export class CancellationReviewNotFoundError extends DomainError {
  constructor() {
    super('CANCELLATION_REVIEW_NOT_FOUND', 'Cancellation review not found.');
  }
}

export class CancellationReviewResolvedError extends DomainError {
  constructor() {
    super(
      'CANCELLATION_REVIEW_RESOLVED',
      'This cancellation was already reviewed.',
    );
  }
}

export class EvidenceNotFoundError extends DomainError {
  constructor() {
    super(
      'EVIDENCE_NOT_FOUND',
      'The guide did not attach any evidence to this cancellation.',
    );
  }
}

export class FinePercentRequiredError extends DomainError {
  constructor() {
    super(
      'FINE_PERCENT_REQUIRED',
      'A strike with a fine needs the fine percentage.',
    );
  }
}

export class FineNotAllowedError extends DomainError {
  constructor() {
    super(
      'FINE_NOT_ALLOWED',
      'A fine percentage is only accepted with STRIKE_AND_FINE.',
    );
  }
}

export class FineTooHighError extends DomainError {
  constructor(maxPercent: number) {
    super(
      'FINE_TOO_HIGH',
      `The fine cannot be higher than ${maxPercent}% of the booking.`,
    );
  }
}

export class StrikeNotFoundError extends DomainError {
  constructor() {
    super('STRIKE_NOT_FOUND', 'Strike not found.');
  }
}

export class StrikeNotActiveError extends DomainError {
  constructor() {
    super('STRIKE_NOT_ACTIVE', 'Only an active strike can be reverted.');
  }
}

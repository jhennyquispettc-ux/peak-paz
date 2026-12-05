import { DomainError } from '../../../common/domain/domain-error.js';

export class ReviewNotFoundError extends DomainError {
  constructor() {
    super('REVIEW_NOT_FOUND', 'Review not found.');
  }
}

export class ReviewAlreadyExistsError extends DomainError {
  constructor() {
    super('REVIEW_ALREADY_EXISTS', 'This tour was already reviewed.');
  }
}

export class ReviewWindowClosedError extends DomainError {
  constructor(days: number) {
    super(
      'REVIEW_WINDOW_CLOSED',
      `A tour can be reviewed once it ends and up to ${days} days later.`,
    );
  }
}

export class HiddenReasonRequiredError extends DomainError {
  constructor() {
    super('HIDDEN_REASON_REQUIRED', 'A reason is required to hide a review.');
  }
}

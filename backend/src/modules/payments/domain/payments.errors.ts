import { DomainError } from '../../../common/domain/domain-error.js';

export class PaymentNotFoundError extends DomainError {
  constructor() {
    super('PAYMENT_NOT_FOUND', 'Payment not found.');
  }
}

export class PayoutNotFoundError extends DomainError {
  constructor() {
    super('PAYOUT_NOT_FOUND', 'Payout not found.');
  }
}

export class PaymentWindowClosedError extends DomainError {
  constructor() {
    super(
      'PAYMENT_WINDOW_CLOSED',
      'The time to pay this booking has already passed.',
    );
  }
}

export class PaymentNotCompletedError extends DomainError {
  constructor() {
    super(
      'PAYMENT_NOT_COMPLETED',
      'The payment was not approved or was declined. No money was charged.',
    );
  }
}

export class PaymentProviderError extends DomainError {
  constructor() {
    super(
      'PAYMENT_PROVIDER_ERROR',
      'The payment provider did not answer. Try again in a moment.',
    );
  }
}

export class TourAlreadyStartedError extends DomainError {
  constructor() {
    super(
      'TOUR_ALREADY_STARTED',
      'A booking cannot be cancelled once the tour has started.',
    );
  }
}

export class PayoutAlreadyPaidError extends DomainError {
  constructor() {
    super('PAYOUT_ALREADY_PAID', 'This payout was already marked as paid.');
  }
}

export class PayoutOnHoldError extends DomainError {
  constructor() {
    super(
      'PAYOUT_ON_HOLD',
      'This payout waits until the open complaint is resolved.',
    );
  }
}

export class PayoutNotReadyError extends DomainError {
  constructor(payableAt: Date) {
    super(
      'PAYOUT_NOT_READY',
      `This payout can be paid from ${payableAt.toISOString()}.`,
    );
  }
}

export class ComplaintNotResolvableError extends DomainError {
  constructor() {
    super(
      'COMPLAINT_TOUR_RUNNING',
      'This complaint can be decided when the tour is closed.',
    );
  }
}

export class ComplaintNotFoundError extends DomainError {
  constructor() {
    super('COMPLAINT_NOT_FOUND', 'Complaint not found.');
  }
}

export class ComplaintAlreadyExistsError extends DomainError {
  constructor() {
    super('COMPLAINT_ALREADY_EXISTS', 'This tour already has a complaint.');
  }
}

export class ComplaintWindowClosedError extends DomainError {
  constructor(hours: number) {
    super(
      'COMPLAINT_WINDOW_CLOSED',
      `A complaint can be made once the tour ends and up to ${hours} hours later.`,
    );
  }
}

export class ComplaintResolvedError extends DomainError {
  constructor() {
    super('COMPLAINT_RESOLVED', 'This complaint was already resolved.');
  }
}

export class RefundPercentRequiredError extends DomainError {
  constructor() {
    super(
      'REFUND_PERCENT_REQUIRED',
      'An accepted complaint needs the refund percentage, even if it is 0.',
    );
  }
}

export class ComplaintOptionsNotAllowedError extends DomainError {
  constructor() {
    super(
      'COMPLAINT_OPTIONS_NOT_ALLOWED',
      'A rejected complaint cannot have a refund or a strike.',
    );
  }
}

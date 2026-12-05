import { DomainError } from '../../../common/domain/domain-error.js';

export class BookingNotFoundError extends DomainError {
  constructor() {
    super('BOOKING_NOT_FOUND', 'Booking not found.');
  }
}

export class GuideNotAuthorizedForRouteError extends DomainError {
  constructor() {
    super(
      'GUIDE_NOT_AUTHORIZED_FOR_ROUTE',
      'This guide is not approved to lead this route.',
    );
  }
}

export class GuideNotAvailableError extends DomainError {
  constructor() {
    super(
      'GUIDE_NOT_AVAILABLE',
      'The guide is not available on that date and time.',
    );
  }
}

export class InsufficientAdvanceError extends DomainError {
  constructor(hours: number) {
    super(
      'INSUFFICIENT_ADVANCE',
      `A booking must be requested at least ${hours} hours before the start.`,
    );
  }
}

export class TooManyPeopleError extends DomainError {
  constructor(max: number) {
    super(
      'TOO_MANY_PEOPLE',
      `A private tour on this route allows up to ${max} people.`,
    );
  }
}

export class BookingAlreadyRequestedError extends DomainError {
  constructor() {
    super(
      'BOOKING_ALREADY_REQUESTED',
      'You already have an open request with this guide for that date.',
    );
  }
}

export class InvalidBookingStatusError extends DomainError {
  constructor(status: string) {
    super(
      'INVALID_BOOKING_STATUS',
      `This action is not allowed while the booking is ${status}.`,
    );
  }
}

export class ResponseWindowClosedError extends DomainError {
  constructor() {
    super(
      'RESPONSE_WINDOW_CLOSED',
      'The time to answer this request has already passed.',
    );
  }
}

export class ReconfirmationNotOpenError extends DomainError {
  constructor() {
    super(
      'RECONFIRMATION_NOT_OPEN',
      'The booking can only be reconfirmed during the 72 hours before the start.',
    );
  }
}

export class AlreadyReconfirmedError extends DomainError {
  constructor() {
    super('ALREADY_RECONFIRMED', 'This booking was already reconfirmed.');
  }
}

export class StartWindowClosedError extends DomainError {
  constructor() {
    super(
      'START_WINDOW_CLOSED',
      'The start can only be marked from one hour before the tour until it ends.',
    );
  }
}

export class AlreadyStartedError extends DomainError {
  constructor() {
    super('ALREADY_STARTED', 'The start of this tour was already confirmed.');
  }
}

export class NoShowReportTooEarlyError extends DomainError {
  constructor() {
    super(
      'NO_SHOW_REPORT_NOT_ALLOWED',
      'A no show can be reported only after the waiting time and while the guide has not started the tour.',
    );
  }
}

export class DisputeAlreadyOpenError extends DomainError {
  constructor() {
    super('DISPUTE_ALREADY_OPEN', 'This booking already has a dispute.');
  }
}

export class TourHelpWindowClosedError extends DomainError {
  constructor() {
    super(
      'HELP_WINDOW_CLOSED',
      'Help can be requested only while the tour is running.',
    );
  }
}

export class TourHelpAlreadyOpenError extends DomainError {
  constructor() {
    super('HELP_ALREADY_OPEN', 'This tour already has an open help request.');
  }
}

export class TourHelpNotFoundError extends DomainError {
  constructor() {
    super('HELP_NOT_FOUND', 'Help request not found.');
  }
}

export class TourHelpAlreadyAttendedError extends DomainError {
  constructor() {
    super('HELP_ALREADY_ATTENDED', 'This help request was already attended.');
  }
}

export class DisputeNotFoundError extends DomainError {
  constructor() {
    super('DISPUTE_NOT_FOUND', 'Dispute not found.');
  }
}

export class DisputeResolvedError extends DomainError {
  constructor() {
    super('DISPUTE_RESOLVED', 'This dispute was already resolved.');
  }
}

export class RescheduleNotFoundError extends DomainError {
  constructor() {
    super('RESCHEDULE_NOT_FOUND', 'Date change proposal not found.');
  }
}

export class RescheduleAlreadyPendingError extends DomainError {
  constructor() {
    super(
      'RESCHEDULE_ALREADY_PENDING',
      'This booking already has a date change waiting for an answer.',
    );
  }
}

export class RescheduleTooLateError extends DomainError {
  constructor(hours: number) {
    super(
      'RESCHEDULE_TOO_LATE',
      `A new date can only be proposed when the tourist still has time to answer, up to ${hours} hours before the tour. Cancel the booking instead.`,
    );
  }
}

export class SameDateError extends DomainError {
  constructor() {
    super('SAME_DATE', 'The new date must be different from the current one.');
  }
}

export class RescheduleClosedError extends DomainError {
  constructor() {
    super(
      'RESCHEDULE_CLOSED',
      'This date change was already answered or has expired.',
    );
  }
}

export class InvalidDateRangeError extends DomainError {
  constructor(maxDays: number) {
    super(
      'INVALID_DATE_RANGE',
      `The range must go forward and cover at most ${maxDays} days.`,
    );
  }
}

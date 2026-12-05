import { DomainError } from '../../../common/domain/domain-error.js';

export class UserNotFoundError extends DomainError {
  constructor() {
    super('USER_NOT_FOUND', 'User not found.');
  }
}

export class CannotChangeOwnStatusError extends DomainError {
  constructor() {
    super(
      'CANNOT_CHANGE_OWN_STATUS',
      'An admin cannot change the status of their own account.',
    );
  }
}

export class UserProfileLockedError extends DomainError {
  constructor() {
    super(
      'PROFILE_LOCKED',
      'Los datos de identidad aprobados requieren una nueva revisión.',
    );
  }
}

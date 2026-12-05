import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';

const LOCKED_STATUS = 423;

export class EmailAlreadyRegisteredException extends ConflictException {
  constructor() {
    super({
      error: 'EMAIL_ALREADY_REGISTERED',
      message: 'That email is already registered.',
    });
  }
}

export class InvalidCredentialsException extends UnauthorizedException {
  constructor() {
    super({
      error: 'INVALID_CREDENTIALS',
      message: 'The email or password is incorrect.',
    });
  }
}

export class InvalidTokenException extends UnauthorizedException {
  constructor() {
    super({
      error: 'INVALID_TOKEN',
      message: 'The session token is missing, invalid or expired.',
    });
  }
}

export class UserSuspendedException extends ForbiddenException {
  constructor() {
    super({
      error: 'USER_SUSPENDED',
      message: 'This account is suspended.',
    });
  }
}

export class InsufficientRoleException extends ForbiddenException {
  constructor() {
    super({
      error: 'INSUFFICIENT_ROLE',
      message: 'Your role does not allow this action.',
    });
  }
}

export class TaxIdAlreadyRegisteredException extends ConflictException {
  constructor() {
    super({
      error: 'TAX_ID_ALREADY_REGISTERED',
      message: 'That tax id is already registered by another agency.',
    });
  }
}

export class AccountLockedException extends HttpException {
  readonly retryAfterSeconds: number;

  constructor(lockedUntil: Date, now: Date = new Date()) {
    const seconds = Math.max(
      1,
      Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000),
    );
    super(
      {
        error: 'ACCOUNT_LOCKED',
        message: `La cuenta está bloqueada temporalmente por intentos fallidos. Intente de nuevo en ${Math.ceil(seconds / 60)} minutos.`,
      },
      LOCKED_STATUS,
    );
    this.retryAfterSeconds = seconds;
  }
}

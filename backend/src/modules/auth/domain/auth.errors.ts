import { DomainError } from '../../../common/domain/domain-error.js';

export class EmailAlreadyRegisteredError extends DomainError {
  constructor() {
    super('EMAIL_ALREADY_REGISTERED', 'That email is already registered.');
  }
}

export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('INVALID_CREDENTIALS', 'The email or password is incorrect.');
  }
}

export class InvalidTokenError extends DomainError {
  constructor() {
    super('INVALID_TOKEN', 'The session token is missing, invalid or expired.');
  }
}

export class UserSuspendedError extends DomainError {
  constructor() {
    super('USER_SUSPENDED', 'This account is suspended.');
  }
}

export class InsufficientRoleError extends DomainError {
  constructor() {
    super('INSUFFICIENT_ROLE', 'Your role does not allow this action.');
  }
}

export class TaxIdAlreadyRegisteredError extends DomainError {
  constructor() {
    super(
      'TAX_ID_ALREADY_REGISTERED',
      'That tax id is already registered by another agency.',
    );
  }
}

export class EmailNotVerifiedError extends DomainError {
  constructor() {
    super('EMAIL_NOT_VERIFIED', 'Confirma tu correo antes de continuar.');
  }
}

export class GuideNotApprovedError extends DomainError {
  constructor() {
    super(
      'PROVIDER_NOT_APPROVED',
      'Completa la revisión de tus documentos antes de ofrecer servicios.',
    );
  }
}

export class DocumentsInReviewError extends DomainError {
  constructor() {
    super(
      'DOCUMENTS_IN_REVIEW',
      'Espera la revisión de tus documentos para aceptar solicitudes.',
    );
  }
}

export class DocumentsExpiredError extends DomainError {
  constructor() {
    super(
      'DOCUMENTS_EXPIRED',
      'Renueva tus documentos para aceptar nuevas solicitudes.',
    );
  }
}

export class AccountLockedError extends DomainError {
  readonly retryAfterSeconds: number;

  constructor(lockedUntil: Date, now: Date) {
    const seconds = Math.max(
      1,
      Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000),
    );
    super(
      'ACCOUNT_LOCKED',
      `La cuenta está bloqueada temporalmente por intentos fallidos. Intente de nuevo en ${Math.ceil(seconds / 60)} minutos.`,
    );
    this.retryAfterSeconds = seconds;
  }
}

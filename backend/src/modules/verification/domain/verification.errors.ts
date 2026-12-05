import { DomainError } from '../../../common/domain/domain-error.js';

export class NotFoundError extends DomainError {
  constructor() {
    super('NOT_FOUND', 'Not Found');
  }
}

export class DocumentFileRequiredError extends DomainError {
  constructor() {
    super('DOCUMENT_FILE_REQUIRED', 'Send the document in the "file" field.');
  }
}

export class InvalidDocumentFileError extends DomainError {
  constructor() {
    super('INVALID_DOCUMENT_FILE', 'Only PDF, JPG or PNG files are accepted.');
  }
}

export class DocumentExpiredError extends DomainError {
  constructor() {
    super(
      'DOCUMENT_EXPIRED',
      'The expiry date of the document has already passed.',
    );
  }
}

export class DocumentNotFoundError extends DomainError {
  constructor() {
    super('DOCUMENT_NOT_FOUND', 'Document not found.');
  }
}

export class DocumentsIncompleteError extends DomainError {
  constructor(missing: string[]) {
    super(
      'DOCUMENTS_INCOMPLETE',
      `Missing or expired documents: ${missing.join(', ')}.`,
      400,
    );
  }
}

export class DocumentsMissingForReviewError extends DomainError {
  constructor() {
    super(
      'DOCUMENTS_INCOMPLETE',
      'Faltan documentos o alguno está vencido.',
      409,
    );
  }
}

export class ProfileLockedError extends DomainError {
  constructor() {
    super(
      'PROFILE_LOCKED',
      'Identity and legal data cannot be changed once the account is approved.',
    );
  }
}

export class ReviewNotAvailableError extends DomainError {
  constructor() {
    super(
      'REVIEW_NOT_AVAILABLE',
      'A new review can only be requested after a rejection.',
    );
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

export class FileNotFoundError extends DomainError {
  constructor() {
    super('FILE_NOT_FOUND', 'The stored file could not be found.');
  }
}

export class EmailNotVerifiedForReviewError extends DomainError {
  constructor() {
    super(
      'EMAIL_NOT_VERIFIED',
      'Confirma tu correo antes de solicitar una revisión.',
    );
  }
}

export class GuideEmailNotVerifiedError extends DomainError {
  constructor() {
    super('EMAIL_NOT_VERIFIED', 'El guía debe confirmar su correo.', 400);
  }
}

export class ReviewAlreadyDecidedError extends DomainError {
  constructor() {
    super(
      'REVIEW_ALREADY_DECIDED',
      'El guía debe solicitar una nueva revisión.',
    );
  }
}

export class VerificationRateLimitedError extends DomainError {
  constructor() {
    super(
      'VERIFICATION_RATE_LIMITED',
      'Espera un minuto antes de solicitar otro correo.',
    );
  }
}

export class InvalidVerificationTokenError extends DomainError {
  constructor() {
    super(
      'INVALID_VERIFICATION_TOKEN',
      'El enlace no es válido, ya se utilizó o venció.',
    );
  }
}

export class InterviewDateInPastError extends DomainError {
  constructor() {
    super(
      'INTERVIEW_DATE_IN_PAST',
      'La entrevista debe agendarse en una fecha futura.',
    );
  }
}

export class InvalidMeetingLinkError extends DomainError {
  constructor() {
    super(
      'INVALID_MEETING_LINK',
      'La entrevista virtual necesita un enlace https válido.',
    );
  }
}

export class InterviewAlreadyScheduledError extends DomainError {
  constructor() {
    super(
      'INTERVIEW_ALREADY_SCHEDULED',
      'Ya hay una entrevista agendada para este proveedor.',
    );
  }
}

export class InterviewAlreadyClosedError extends DomainError {
  constructor() {
    super(
      'INTERVIEW_ALREADY_CLOSED',
      'Esta entrevista ya tiene un resultado o fue cancelada.',
    );
  }
}

export class PremisesNotVisitedError extends DomainError {
  constructor() {
    super(
      'PREMISES_NOT_VISITED',
      'Confirma que verificaste el local de la agencia.',
    );
  }
}

export class CredentialTypeRequiredError extends DomainError {
  constructor() {
    super(
      'CREDENTIAL_TYPE_REQUIRED',
      'Indica si la credencial es SIRETUR o FEBOGUIT.',
    );
  }
}

export class InterviewApprovalBlockedError extends DomainError {
  constructor(code: string, message: string) {
    super(code, message);
  }
}

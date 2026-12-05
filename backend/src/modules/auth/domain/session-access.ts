import { UserRole, UserStatus } from '../../users/domain/users.enums.js';
import {
  DocumentsExpiredError,
  DocumentsInReviewError,
  EmailNotVerifiedError,
  GuideNotApprovedError,
  UserSuspendedError,
} from './auth.errors.js';

export interface GuideAccess {
  approved: boolean;
  everApproved: boolean;
  documentsCurrent: boolean;
}

export interface AccessOptions {
  allowUnverifiedEmail: boolean;
  requiresCurrentDocuments: boolean;
}

export interface AccessSubject {
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
}

const EMAIL_VERIFIED_ROLES = [UserRole.TOURIST, UserRole.GUIDE];

export function assertAccountActive(subject: AccessSubject): void {
  if (subject.status === UserStatus.SUSPENDED) throw new UserSuspendedError();
}

export function assertEmailVerified(
  subject: AccessSubject,
  options: AccessOptions,
): void {
  if (
    !options.allowUnverifiedEmail &&
    EMAIL_VERIFIED_ROLES.includes(subject.role) &&
    !subject.emailVerifiedAt
  ) {
    throw new EmailNotVerifiedError();
  }
}

export function needsGuideAccess(
  subject: AccessSubject,
  options: AccessOptions,
): boolean {
  return !options.allowUnverifiedEmail && subject.role === UserRole.GUIDE;
}

export function assertGuideMayWork(
  guide: GuideAccess | null,
  options: AccessOptions,
): void {
  if (!guide || (!guide.approved && !guide.everApproved)) {
    throw new GuideNotApprovedError();
  }
  if (options.requiresCurrentDocuments && !guide.approved) {
    throw new DocumentsInReviewError();
  }
  if (options.requiresCurrentDocuments && !guide.documentsCurrent) {
    throw new DocumentsExpiredError();
  }
}

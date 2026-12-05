import { omit } from '../../../../common/infrastructure/omit.js';
import type {
  CredentialReview,
  EmailVerification,
} from '../../domain/account-verification.js';
import type { DocumentReview } from '../../domain/document-review.js';
import type { ProviderInterview } from '../../domain/interview.js';
import { CredentialReview as CredentialReviewOrm } from './credential-review.entity.js';
import { DocumentReview as DocumentReviewOrm } from './document-review.entity.js';
import { EmailVerification as EmailVerificationOrm } from './email-verification.entity.js';
import { ProviderInterview as ProviderInterviewOrm } from './provider-interview.entity.js';

export function toDomainEmailVerification(
  orm: EmailVerificationOrm,
): EmailVerification {
  return omit(orm, ['user']);
}

export function toOrmEmailVerification(
  record: EmailVerification,
): EmailVerificationOrm {
  return Object.assign(new EmailVerificationOrm(), record);
}

export function toDomainCredentialReview(
  orm: CredentialReviewOrm,
): CredentialReview {
  return omit(orm, ['user', 'reviewer']);
}

export function toDomainDocumentReview(orm: DocumentReviewOrm): DocumentReview {
  return omit(orm, []);
}

export function toDomainInterview(
  orm: ProviderInterviewOrm,
): ProviderInterview {
  return omit(orm, []);
}

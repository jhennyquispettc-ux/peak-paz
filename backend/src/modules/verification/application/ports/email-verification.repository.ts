import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  CredentialReview,
  EmailDeliveryChanges,
  EmailVerification,
  NewCredentialReview,
} from '../../domain/account-verification.js';

export interface EmailVerificationRepository {
  lockIdentity(userId: string, tx: TransactionContext): Promise<void>;
  find(userId: string): Promise<EmailVerification | null>;
  findForUpdate(
    userId: string,
    tx: TransactionContext,
  ): Promise<EmailVerification | null>;
  findByTokenForUpdate(
    tokenHash: string,
    tx: TransactionContext,
  ): Promise<EmailVerification | null>;
  save(
    record: EmailVerification,
    tx: TransactionContext,
  ): Promise<EmailVerification>;
  markDelivery(
    userId: string,
    nonce: string,
    changes: EmailDeliveryChanges,
  ): Promise<void>;
  listReviews(userId: string): Promise<CredentialReview[]>;
  latestReview(
    userId: string,
    tx: TransactionContext,
  ): Promise<CredentialReview | null>;
  saveReview(
    data: NewCredentialReview,
    tx: TransactionContext,
  ): Promise<CredentialReview>;
}

export const EMAIL_VERIFICATION_REPOSITORY = Symbol(
  'EMAIL_VERIFICATION_REPOSITORY',
);

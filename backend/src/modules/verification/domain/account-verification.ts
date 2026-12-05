export const VERIFIABLE_ROLES = ['TOURIST', 'GUIDE'];

export type CredentialReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ReviewSnapshot {
  firstName: string;
  lastName: string;
  nationalId: string;
  documents: { id: string; type: string; expiresAt: string | null }[];
}

export interface CredentialReview {
  id: string;
  userId: string;
  fingerprint: string;
  snapshot: ReviewSnapshot;
  status: CredentialReviewStatus;
  reason: string | null;
  reviewerId: string | null;
  decidedAt: Date | null;
  createdAt: Date;
}

export interface NewCredentialReview {
  id?: string;
  userId: string;
  fingerprint: string;
  snapshot: ReviewSnapshot;
  status: CredentialReviewStatus;
  reason?: string | null;
  reviewerId?: string | null;
  decidedAt?: Date | null;
}

export interface EmailVerification {
  userId: string;
  email: string;
  tokenHash: string | null;
  tokenNonce: string | null;
  tokenExpiresAt: Date | null;
  nextResendAt: Date;
  emailSentAt: Date | null;
  emailFailedAt: Date | null;
  createdAt: Date;
}

export interface EmailDeliveryChanges {
  emailSentAt?: Date | null;
  emailFailedAt?: Date | null;
}

export interface VerificationState {
  userId: string;
  email: string;
  emailVerifiedAt: Date | null;
  emailSentAt: Date | null;
  emailFailedAt: Date | null;
  nextResendAt: Date;
  tokenExpiresAt: Date | null;
  reviews: Pick<
    CredentialReview,
    'id' | 'status' | 'reason' | 'createdAt' | 'decidedAt' | 'reviewerId'
  >[];
}

export interface GuideCredentialSubject {
  userId: string;
  nationalId: string;
  user: { firstName: string; lastName: string; emailVerifiedAt: Date | null };
  documents: { id: string; type: string; expiresAt: string | null }[];
}

export function buildGuideSnapshot(
  profile: GuideCredentialSubject,
): ReviewSnapshot {
  return {
    firstName: profile.user.firstName.trim(),
    lastName: profile.user.lastName.trim(),
    nationalId: profile.nationalId,
    documents: profile.documents
      .map(({ id, type, expiresAt }) => ({ id, type, expiresAt }))
      .sort((a, b) => a.type.localeCompare(b.type)),
  };
}

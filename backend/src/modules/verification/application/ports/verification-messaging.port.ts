export interface VerificationEvent {
  data: Record<string, unknown>;
}

export type VerificationEventHandler = (
  event: VerificationEvent,
) => Promise<void>;

export interface EmailCommand {
  userId: string;
  nonce: string;
  to: string;
  firstName: string;
  language: string;
  link: string;
  expiresInMinutes: number;
  deliveryId: string;
}

export interface DocumentReviewCommand {
  reviewId: string;
  documents: {
    id: string;
    type: string;
    expectedName: string;
    url: string;
  }[];
}

export interface VerificationMessaging {
  onEmailSent(handler: VerificationEventHandler): void;
  onEmailFailed(handler: VerificationEventHandler): void;
  onDocumentReviewed(handler: VerificationEventHandler): void;
  onDocumentReviewFailed(handler: VerificationEventHandler): void;
  sendEmail(command: EmailCommand): Promise<void>;
  requestDocumentReview(command: DocumentReviewCommand): Promise<void>;
}

export const VERIFICATION_MESSAGING = Symbol('VERIFICATION_MESSAGING');

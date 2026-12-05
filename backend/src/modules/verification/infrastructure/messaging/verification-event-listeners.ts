import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { AccountVerificationService } from '../../application/account-verification.service.js';
import { DocumentReviewService } from '../../application/document-review.service.js';
import {
  VERIFICATION_MESSAGING,
  type VerificationMessaging,
} from '../../application/ports/verification-messaging.port.js';

@Injectable()
export class VerificationEventListeners implements OnModuleInit {
  constructor(
    @Inject(VERIFICATION_MESSAGING)
    private readonly messaging: VerificationMessaging,
    private readonly accountVerification: AccountVerificationService,
    private readonly documentReviews: DocumentReviewService,
  ) {}

  onModuleInit(): void {
    this.messaging.onEmailSent((event) =>
      this.accountVerification.recordEmailSent(event),
    );
    this.messaging.onEmailFailed((event) =>
      this.accountVerification.recordEmailFailed(event),
    );
    this.messaging.onDocumentReviewed((event) =>
      this.documentReviews.onReviewed(event),
    );
    this.messaging.onDocumentReviewFailed((event) =>
      this.documentReviews.onReviewFailed(event),
    );
  }
}

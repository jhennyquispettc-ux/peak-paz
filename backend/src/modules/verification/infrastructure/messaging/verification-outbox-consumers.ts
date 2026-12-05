import { Injectable } from '@nestjs/common';
import { OnOutboxMessage, type OutboxHandlerContext } from '@nestjs/outbox';
import { AccountVerificationService } from '../../application/account-verification.service.js';
import { DocumentReviewService } from '../../application/document-review.service.js';

@Injectable()
export class VerificationOutboxConsumers {
  constructor(
    private readonly accountVerification: AccountVerificationService,
    private readonly documentReviews: DocumentReviewService,
  ) {}

  @OnOutboxMessage('account.verification', {
    consumer: 'registration-verification',
  })
  deliverVerification(
    { userId, nonce }: { userId: string; nonce?: string },
    context: OutboxHandlerContext,
  ): Promise<void> {
    return this.accountVerification.deliver(userId, nonce, context.message.id);
  }

  @OnOutboxMessage('document.review', { consumer: 'document-review' })
  deliverDocumentReview({ reviewId }: { reviewId: string }): Promise<void> {
    return this.documentReviews.deliver(reviewId);
  }
}

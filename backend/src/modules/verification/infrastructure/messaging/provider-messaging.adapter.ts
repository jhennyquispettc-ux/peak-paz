import { Injectable } from '@nestjs/common';
import {
  DOCUMENT_REVIEW_FAILED_TYPE,
  DOCUMENT_REVIEW_TYPE,
  DOCUMENT_REVIEWED_TYPE,
  EMAIL_FAILED_TYPE,
  EMAIL_SEND_TYPE,
  EMAIL_SENT_TYPE,
} from '../../../messaging/domain/messaging.contracts.js';
import { MessagingService } from '../../../messaging/application/messaging.service.js';
import type {
  DocumentReviewCommand,
  EmailCommand,
  VerificationEventHandler,
  VerificationMessaging,
} from '../../application/ports/verification-messaging.port.js';

@Injectable()
export class ProviderMessagingAdapter implements VerificationMessaging {
  constructor(private readonly messaging: MessagingService) {}

  onEmailSent(handler: VerificationEventHandler): void {
    this.messaging.onEvent(EMAIL_SENT_TYPE, handler);
  }

  onEmailFailed(handler: VerificationEventHandler): void {
    this.messaging.onEvent(EMAIL_FAILED_TYPE, handler);
  }

  onDocumentReviewed(handler: VerificationEventHandler): void {
    this.messaging.onEvent(DOCUMENT_REVIEWED_TYPE, handler);
  }

  onDocumentReviewFailed(handler: VerificationEventHandler): void {
    this.messaging.onEvent(DOCUMENT_REVIEW_FAILED_TYPE, handler);
  }

  sendEmail(command: EmailCommand): Promise<void> {
    return this.messaging.sendCommand(EMAIL_SEND_TYPE, { ...command });
  }

  requestDocumentReview(command: DocumentReviewCommand): Promise<void> {
    return this.messaging.sendCommand(DOCUMENT_REVIEW_TYPE, { ...command });
  }
}

import { Global, Module } from '@nestjs/common';
import { OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromTypeOrm, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { GuidesModule } from '../guides/guides.module.js';
import { MessagingModule } from '../messaging/messaging.module.js';
import { AccountVerificationService } from './application/account-verification.service.js';
import { DocumentReviewService } from './application/document-review.service.js';
import { InterviewService } from './application/interview.service.js';
import { DOCUMENT_REVIEW_REPOSITORY } from './application/ports/document-review.repository.js';
import { EMAIL_VERIFICATION_REPOSITORY } from './application/ports/email-verification.repository.js';
import { INTERVIEW_REPOSITORY } from './application/ports/interview.repository.js';
import { OUTBOX_PUBLISHER } from './application/ports/outbox-publisher.port.js';
import { PROVIDER_SUBJECTS } from './application/ports/provider-subjects.port.js';
import { USER_ACCOUNTS } from './application/ports/user-accounts.port.js';
import { VERIFICATION_MESSAGING } from './application/ports/verification-messaging.port.js';
import { VERIFICATION_SETTINGS } from './application/ports/verification-settings.port.js';
import { ConfigVerificationSettings } from './infrastructure/adapters/config-verification-settings.js';
import { ProviderSubjectsAdapter } from './infrastructure/adapters/provider-subjects.adapter.js';
import { UserAccountsAdapter } from './infrastructure/adapters/user-accounts.adapter.js';
import { AccountVerificationController } from './infrastructure/http/account-verification.controller.js';
import { DocumentReviewController } from './infrastructure/http/document-review.controller.js';
import { InterviewController } from './infrastructure/http/interview.controller.js';
import { OutboxPublisherAdapter } from './infrastructure/messaging/outbox-publisher.adapter.js';
import { ProviderMessagingAdapter } from './infrastructure/messaging/provider-messaging.adapter.js';
import { VerificationEventListeners } from './infrastructure/messaging/verification-event-listeners.js';
import { VerificationOutboxConsumers } from './infrastructure/messaging/verification-outbox-consumers.js';
import { CredentialReview } from './infrastructure/persistence/credential-review.entity.js';
import { DocumentReview } from './infrastructure/persistence/document-review.entity.js';
import { EmailVerification } from './infrastructure/persistence/email-verification.entity.js';
import { ProviderInterview } from './infrastructure/persistence/provider-interview.entity.js';
import { TypeOrmDocumentReviewRepository } from './infrastructure/persistence/typeorm-document-review.repository.js';
import { TypeOrmEmailVerificationRepository } from './infrastructure/persistence/typeorm-email-verification.repository.js';
import { TypeOrmInterviewRepository } from './infrastructure/persistence/typeorm-interview.repository.js';

@Global()
@Module({
  imports: [
    OutboxModule.forRoot({ relay: { pollInterval: '1s' } }),
    TypeOrmModule.forFeature([
      EmailVerification,
      CredentialReview,
      DocumentReview,
      ProviderInterview,
    ]),
    MessagingModule,
    GuidesModule,
    AgenciesModule,
  ],
  providers: [
    {
      provide: EMAIL_VERIFICATION_REPOSITORY,
      useClass: TypeOrmEmailVerificationRepository,
    },
    {
      provide: DOCUMENT_REVIEW_REPOSITORY,
      useClass: TypeOrmDocumentReviewRepository,
    },
    { provide: INTERVIEW_REPOSITORY, useClass: TypeOrmInterviewRepository },
    { provide: PROVIDER_SUBJECTS, useClass: ProviderSubjectsAdapter },
    { provide: USER_ACCOUNTS, useClass: UserAccountsAdapter },
    { provide: VERIFICATION_SETTINGS, useClass: ConfigVerificationSettings },
    { provide: VERIFICATION_MESSAGING, useClass: ProviderMessagingAdapter },
    { provide: OUTBOX_PUBLISHER, useClass: OutboxPublisherAdapter },
    AccountVerificationService,
    DocumentReviewService,
    InterviewService,
    VerificationEventListeners,
    VerificationOutboxConsumers,
    {
      provide: PostgresOutboxStore,
      inject: [DataSource, OutboxStorage],
      useFactory: (db: DataSource, storage: OutboxStorage) =>
        new PostgresOutboxStore(
          { executor: fromTypeOrm(db), migrate: true },
          storage,
        ),
    },
  ],
  controllers: [
    AccountVerificationController,
    DocumentReviewController,
    InterviewController,
  ],
  exports: [
    AccountVerificationService,
    DocumentReviewService,
    InterviewService,
  ],
})
export class VerificationModule {}

import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  buildGuideSnapshot,
  VERIFIABLE_ROLES,
  type CredentialReview,
  type EmailDeliveryChanges,
  type EmailVerification,
  type GuideCredentialSubject,
  type VerificationState,
} from '../domain/account-verification.js';
import { emailToken, hashToken, newNonce } from '../domain/email-token.js';
import {
  GuideEmailNotVerifiedError,
  InvalidVerificationTokenError,
  NotFoundError,
  ReviewAlreadyDecidedError,
  VerificationRateLimitedError,
} from '../domain/verification.errors.js';
import {
  EMAIL_VERIFICATION_REPOSITORY,
  type EmailVerificationRepository,
} from './ports/email-verification.repository.js';
import {
  OUTBOX_PUBLISHER,
  type OutboxPublisher,
} from './ports/outbox-publisher.port.js';
import {
  USER_ACCOUNTS,
  type AccountUser,
  type UserAccounts,
} from './ports/user-accounts.port.js';
import {
  VERIFICATION_MESSAGING,
  type VerificationEvent,
  type VerificationMessaging,
} from './ports/verification-messaging.port.js';
import {
  VERIFICATION_SETTINGS,
  type VerificationSettings,
} from './ports/verification-settings.port.js';

export interface EnqueueUser {
  id: string;
  email: string;
  role: string;
}

@Injectable()
export class AccountVerificationService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EMAIL_VERIFICATION_REPOSITORY)
    private readonly records: EmailVerificationRepository,
    @Inject(USER_ACCOUNTS) private readonly users: UserAccounts,
    @Inject(VERIFICATION_MESSAGING)
    private readonly messaging: VerificationMessaging,
    @Inject(VERIFICATION_SETTINGS)
    private readonly settings: VerificationSettings,
    @Inject(OUTBOX_PUBLISHER) private readonly outbox: OutboxPublisher,
  ) {}

  async enqueue(tx: TransactionContext, user: EnqueueUser): Promise<void> {
    if (!VERIFIABLE_ROLES.includes(user.role)) return;
    await this.issue(this.newRecord(user.id, user.email), tx);
  }

  async deliver(
    userId: string,
    nonce: string | undefined,
    deliveryId: string,
  ): Promise<void> {
    const [record, user] = await Promise.all([
      this.records.find(userId),
      this.users.findById(userId),
    ]);
    if (
      !record ||
      !user ||
      user.emailVerifiedAt ||
      !nonce ||
      record.tokenNonce !== nonce ||
      !record.tokenExpiresAt ||
      record.tokenExpiresAt <= this.clock.now()
    ) {
      return;
    }
    const link = new URL('/verificar-correo', this.settings.publicWebUrl);
    link.hash = `token=${this.token(userId, nonce)}`;
    await this.messaging.sendEmail({
      userId,
      nonce,
      to: record.email,
      firstName: user.firstName,
      language: user.language,
      link: link.toString(),
      expiresInMinutes: this.settings.emailTokenMinutes,
      deliveryId,
    });
  }

  async status(userId: string): Promise<VerificationState> {
    const user = await this.verifiableUser(userId);
    if (!user.emailVerifiedAt) await this.ensureCase(user);
    const [record, reviews] = await Promise.all([
      this.records.find(userId),
      this.records.listReviews(userId),
    ]);
    return {
      userId,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      emailSentAt: record?.emailSentAt ?? null,
      emailFailedAt: record?.emailFailedAt ?? null,
      nextResendAt: record?.nextResendAt ?? this.clock.now(),
      tokenExpiresAt: record?.tokenExpiresAt ?? null,
      reviews: reviews.map(
        ({ id, status, reason, createdAt, decidedAt, reviewerId }) => ({
          id,
          status,
          reason,
          createdAt,
          decidedAt,
          reviewerId,
        }),
      ),
    };
  }

  async resend(userId: string): Promise<VerificationState> {
    const user = await this.verifiableUser(userId);
    if (!user.emailVerifiedAt) {
      await this.ensureCase(user);
      await this.unitOfWork.run(async (tx) => {
        const record = await this.records.findForUpdate(userId, tx);
        if (!record) throw new NotFoundError();
        if (record.nextResendAt > this.clock.now()) {
          throw new VerificationRateLimitedError();
        }
        await this.issue(record, tx);
      });
      this.outbox.notify();
    }
    return this.status(userId);
  }

  async confirm(token: string): Promise<{ verified: true }> {
    await this.unitOfWork.run(async (tx) => {
      const record = await this.records.findByTokenForUpdate(
        hashToken(token),
        tx,
      );
      if (
        !record ||
        !record.tokenExpiresAt ||
        record.tokenExpiresAt <= this.clock.now()
      ) {
        throw new InvalidVerificationTokenError();
      }
      const updated = await this.users.markEmailVerified(
        record.userId,
        record.email,
        this.clock.now(),
        tx,
      );
      if (!updated) throw new InvalidVerificationTokenError();
      record.tokenHash = null;
      record.tokenNonce = null;
      await this.records.save(record, tx);
    });
    return { verified: true };
  }

  async submitGuide(
    profile: GuideCredentialSubject,
    resubmit: boolean,
    tx: TransactionContext,
  ): Promise<CredentialReview> {
    const snapshot = buildGuideSnapshot(profile);
    const fingerprint = hashToken(JSON.stringify(snapshot));
    const latest = await this.records.latestReview(profile.userId, tx);
    if (
      latest?.fingerprint === fingerprint &&
      !(resubmit && latest.status === 'REJECTED')
    ) {
      return latest;
    }
    return this.records.saveReview(
      {
        userId: profile.userId,
        fingerprint,
        snapshot,
        status: 'PENDING',
      },
      tx,
    );
  }

  async decideGuide(
    profile: GuideCredentialSubject,
    status: 'APPROVED' | 'REJECTED',
    adminId: string,
    reason: string | undefined,
    tx: TransactionContext,
  ): Promise<CredentialReview> {
    if (status === 'APPROVED' && !profile.user.emailVerifiedAt) {
      throw new GuideEmailNotVerifiedError();
    }
    const review = await this.submitGuide(profile, false, tx);
    if (review.status !== 'PENDING') {
      if (
        review.status === status &&
        review.reviewerId === adminId &&
        review.reason === (reason ?? null)
      ) {
        return review;
      }
      throw new ReviewAlreadyDecidedError();
    }
    return this.records.saveReview(
      {
        ...review,
        status,
        reason: reason ?? null,
        reviewerId: adminId,
        decidedAt: this.clock.now(),
      },
      tx,
    );
  }

  async recordEmailSent(event: VerificationEvent): Promise<void> {
    await this.recordDelivery(event, {
      emailSentAt: this.clock.now(),
      emailFailedAt: null,
    });
  }

  async recordEmailFailed(event: VerificationEvent): Promise<void> {
    await this.recordDelivery(event, { emailFailedAt: this.clock.now() });
  }

  private token(userId: string, nonce: string): string {
    return emailToken(this.settings.tokenSecret, userId, nonce);
  }

  private newRecord(userId: string, email: string): EmailVerification {
    return {
      userId,
      email,
      tokenHash: null,
      tokenNonce: null,
      tokenExpiresAt: null,
      nextResendAt: this.clock.now(),
      emailSentAt: null,
      emailFailedAt: null,
      createdAt: this.clock.now(),
    };
  }

  private async verifiableUser(userId: string): Promise<AccountUser> {
    const user = await this.users.findById(userId);
    if (!user || !VERIFIABLE_ROLES.includes(user.role)) {
      throw new NotFoundError();
    }
    return user;
  }

  private async ensureCase(user: AccountUser): Promise<void> {
    if (await this.records.find(user.id)) return;
    await this.unitOfWork.run(async (tx) => {
      await this.records.lockIdentity(user.id, tx);
      if (await this.records.findForUpdate(user.id, tx)) return;
      await this.enqueue(tx, user);
    });
    this.outbox.notify();
  }

  private async issue(
    record: EmailVerification,
    tx: TransactionContext,
  ): Promise<void> {
    const now = this.clock.now().getTime();
    const nonce = newNonce();
    record.tokenNonce = nonce;
    record.tokenHash = hashToken(this.token(record.userId, nonce));
    record.tokenExpiresAt = new Date(
      now + this.settings.emailTokenMinutes * 60_000,
    );
    record.nextResendAt = new Date(
      now + this.settings.emailResendSeconds * 1000,
    );
    record.emailSentAt = null;
    record.emailFailedAt = null;
    await this.records.save(record, tx);
    await this.outbox.add(tx, {
      topic: 'account.verification',
      key: record.userId,
      payload: { userId: record.userId, nonce },
    });
  }

  private async recordDelivery(
    event: VerificationEvent,
    changes: EmailDeliveryChanges,
  ): Promise<void> {
    const { userId, nonce } = event.data;
    if (typeof userId !== 'string' || typeof nonce !== 'string') return;
    await this.records.markDelivery(userId, nonce, changes);
  }
}

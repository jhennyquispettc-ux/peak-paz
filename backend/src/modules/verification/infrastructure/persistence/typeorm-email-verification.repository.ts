import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { EmailVerificationRepository } from '../../application/ports/email-verification.repository.js';
import type {
  CredentialReview,
  EmailDeliveryChanges,
  EmailVerification,
  NewCredentialReview,
} from '../../domain/account-verification.js';
import { CredentialReview as CredentialReviewOrm } from './credential-review.entity.js';
import { EmailVerification as EmailVerificationOrm } from './email-verification.entity.js';
import {
  toDomainCredentialReview,
  toDomainEmailVerification,
  toOrmEmailVerification,
} from './verification.mapper.js';

@Injectable()
export class TypeOrmEmailVerificationRepository implements EmailVerificationRepository {
  constructor(
    @InjectRepository(EmailVerificationOrm)
    private readonly emails: Repository<EmailVerificationOrm>,
    @InjectRepository(CredentialReviewOrm)
    private readonly reviews: Repository<CredentialReviewOrm>,
  ) {}

  async lockIdentity(userId: string, tx: TransactionContext): Promise<void> {
    await (tx as EntityManager).query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [userId],
    );
  }

  async find(userId: string): Promise<EmailVerification | null> {
    const found = await this.emails.findOneBy({ userId });
    return found ? toDomainEmailVerification(found) : null;
  }

  async findForUpdate(
    userId: string,
    tx: TransactionContext,
  ): Promise<EmailVerification | null> {
    const found = await (tx as EntityManager)
      .getRepository(EmailVerificationOrm)
      .findOne({ where: { userId }, lock: { mode: 'pessimistic_write' } });
    return found ? toDomainEmailVerification(found) : null;
  }

  async findByTokenForUpdate(
    tokenHash: string,
    tx: TransactionContext,
  ): Promise<EmailVerification | null> {
    const found = await (tx as EntityManager)
      .getRepository(EmailVerificationOrm)
      .findOne({ where: { tokenHash }, lock: { mode: 'pessimistic_write' } });
    return found ? toDomainEmailVerification(found) : null;
  }

  async save(
    record: EmailVerification,
    tx: TransactionContext,
  ): Promise<EmailVerification> {
    const saved = await (tx as EntityManager)
      .getRepository(EmailVerificationOrm)
      .save(toOrmEmailVerification(record));
    return toDomainEmailVerification(saved);
  }

  async markDelivery(
    userId: string,
    nonce: string,
    changes: EmailDeliveryChanges,
  ): Promise<void> {
    await this.emails.update({ userId, tokenNonce: nonce }, changes);
  }

  async listReviews(userId: string): Promise<CredentialReview[]> {
    const found = await this.reviews.find({
      where: { userId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return found.map(toDomainCredentialReview);
  }

  async latestReview(
    userId: string,
    tx: TransactionContext,
  ): Promise<CredentialReview | null> {
    const found = await (tx as EntityManager)
      .getRepository(CredentialReviewOrm)
      .findOne({
        where: { userId },
        order: { createdAt: 'DESC', id: 'DESC' },
      });
    return found ? toDomainCredentialReview(found) : null;
  }

  async saveReview(
    data: NewCredentialReview,
    tx: TransactionContext,
  ): Promise<CredentialReview> {
    const repository = (tx as EntityManager).getRepository(CredentialReviewOrm);
    const saved = await repository.save(repository.create(data));
    return toDomainCredentialReview(saved);
  }
}

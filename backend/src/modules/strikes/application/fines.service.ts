import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { SanctionedProvider } from '../../../common/domain/provider.js';
import { round2 } from '../../payments/domain/money.js';
import { allocateFines } from '../domain/sanctions.js';
import type {
  CancellationReview,
  ComplaintDeduction,
} from '../domain/strike.js';
import {
  CANCELLATION_REVIEW_REPOSITORY,
  type CancellationReviewRepository,
} from './ports/cancellation-review.repository.js';
import {
  COMPLAINT_DEDUCTIONS,
  type ComplaintDeductions,
} from './ports/complaint-deductions.port.js';

interface PendingCharge {
  id: string;
  pending: number;
  createdAt: Date;
  apply: (amount: number) => Promise<void>;
}

@Injectable()
export class FinesService {
  constructor(
    @Inject(CANCELLATION_REVIEW_REPOSITORY)
    private readonly reviews: CancellationReviewRepository,
    @Inject(COMPLAINT_DEDUCTIONS)
    private readonly complaints: ComplaintDeductions,
  ) {}

  async settle(
    provider: SanctionedProvider,
    available: number,
    tx: TransactionContext,
  ): Promise<number> {
    const [reviews, complaints] = await Promise.all([
      this.reviews.findUnsettledFinesForUpdate(provider, tx),
      this.complaints.findUnsettledForUpdate(provider, tx),
    ]);
    const charges = [
      ...reviews.map((review) => this.reviewCharge(review, tx)),
      ...complaints.map((complaint) => this.complaintCharge(complaint, tx)),
    ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    if (charges.length === 0) return 0;

    const settlements = allocateFines(available, charges);
    let total = 0;
    for (const settlement of settlements) {
      await charges
        .find((charge) => charge.id === settlement.id)!
        .apply(settlement.amount);
      total = round2(total + settlement.amount);
    }
    return total;
  }

  async pendingFor(provider: SanctionedProvider): Promise<number> {
    const [fines, deductions] = await Promise.all([
      this.reviews.sumPendingFines(provider),
      this.complaints.sumPending(provider),
    ]);
    return round2(fines + deductions);
  }

  private reviewCharge(
    review: CancellationReview,
    tx: TransactionContext,
  ): PendingCharge {
    return {
      id: review.id,
      pending: round2(review.fineAmount - review.fineSettled),
      createdAt: review.createdAt,
      apply: (amount) =>
        this.reviews.recordSettlement(
          review.id,
          round2(review.fineSettled + amount),
          tx,
        ),
    };
  }

  private complaintCharge(
    complaint: ComplaintDeduction,
    tx: TransactionContext,
  ): PendingCharge {
    return {
      id: complaint.id,
      pending: round2(complaint.deductionAmount - complaint.deductionSettled),
      createdAt: complaint.createdAt,
      apply: (amount) =>
        this.complaints.recordSettlement(
          complaint.id,
          round2(complaint.deductionSettled + amount),
          tx,
        ),
    };
  }
}

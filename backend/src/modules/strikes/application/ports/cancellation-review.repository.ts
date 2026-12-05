import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import type {
  CancellationResolutionRecord,
  CancellationReview,
  NewCancellationReview,
} from '../../domain/strike.js';
import type { CancellationReviewStatus } from '../../domain/strikes.enums.js';

export interface CancellationReviewPageFilters {
  skip: number;
  take: number;
  status?: CancellationReviewStatus;
}

export interface CancellationReviewRepository {
  insert(
    data: NewCancellationReview,
    tx: TransactionContext,
  ): Promise<CancellationReview>;
  recordResolution(
    id: string,
    resolution: CancellationResolutionRecord,
    tx: TransactionContext,
  ): Promise<void>;
  recordSettlement(
    id: string,
    fineSettled: number,
    tx: TransactionContext,
  ): Promise<void>;
  findById(
    id: string,
    tx?: TransactionContext,
  ): Promise<CancellationReview | null>;
  lockById(id: string, tx: TransactionContext): Promise<void>;
  findPage(
    filters: CancellationReviewPageFilters,
  ): Promise<Page<CancellationReview>>;
  findUnsettledFinesForUpdate(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<CancellationReview[]>;
  sumPendingFines(provider: SanctionedProvider): Promise<number>;
}

export const CANCELLATION_REVIEW_REPOSITORY = Symbol(
  'CANCELLATION_REVIEW_REPOSITORY',
);

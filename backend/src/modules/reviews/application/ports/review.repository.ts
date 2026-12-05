import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import type {
  NewReview,
  RatingSummary,
  Review,
  ReviewVisibility,
} from '../../domain/review.js';

export interface ReviewPageFilters {
  skip: number;
  take: number;
  provider?: SanctionedProvider;
  hidden?: boolean;
}

export interface ReviewRepository {
  insert(data: NewReview, tx: TransactionContext): Promise<void>;
  updateVisibility(
    id: string,
    visibility: ReviewVisibility,
    tx: TransactionContext,
  ): Promise<void>;
  existsForBooking(bookingId: string, tx: TransactionContext): Promise<boolean>;
  findByBooking(bookingId: string): Promise<Review | null>;
  findById(id: string, tx?: TransactionContext): Promise<Review | null>;
  lockById(id: string, tx: TransactionContext): Promise<void>;
  ratingFor(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<RatingSummary>;
  findPage(filters: ReviewPageFilters): Promise<Page<Review>>;
}

export const REVIEW_REPOSITORY = Symbol('REVIEW_REPOSITORY');

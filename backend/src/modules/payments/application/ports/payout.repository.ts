import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  NewPayout,
  Payout,
  PayoutPageFilters,
} from '../../domain/payment.js';

export interface PayoutRepository {
  insertIfMissing(data: NewPayout, tx: TransactionContext): Promise<void>;
  existsForBooking(bookingId: string, tx: TransactionContext): Promise<boolean>;
  findPendingForBookingForUpdate(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Payout | null>;
  save(payout: Payout, tx?: TransactionContext): Promise<Payout>;
  findById(id: string): Promise<Payout | null>;
  findPage(filters: PayoutPageFilters): Promise<Page<Payout>>;
}

export const PAYOUT_REPOSITORY = Symbol('PAYOUT_REPOSITORY');

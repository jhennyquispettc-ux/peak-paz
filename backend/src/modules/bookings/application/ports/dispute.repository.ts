import type { Page } from '../../../../common/domain/page.js';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { DisputeStatus } from '../../domain/bookings.enums.js';
import type { Dispute, NewDispute } from '../../domain/dispute.js';

export interface DisputePageFilters {
  skip: number;
  take: number;
  status?: DisputeStatus;
}

export interface DisputeRepository {
  insert(data: NewDispute, tx: TransactionContext): Promise<Dispute>;
  save(dispute: Dispute, tx: TransactionContext): Promise<Dispute>;
  existsForBooking(bookingId: string, tx: TransactionContext): Promise<boolean>;
  findById(id: string, tx?: TransactionContext): Promise<Dispute | null>;
  lockById(id: string, tx: TransactionContext): Promise<void>;
  findPage(filters: DisputePageFilters): Promise<Page<Dispute>>;
}

export const DISPUTE_REPOSITORY = Symbol('DISPUTE_REPOSITORY');

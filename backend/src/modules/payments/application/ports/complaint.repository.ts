import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  Complaint,
  ComplaintPageFilters,
  NewComplaint,
} from '../../domain/complaint.js';

export interface ComplaintRepository {
  insert(data: NewComplaint, tx: TransactionContext): Promise<void>;
  save(complaint: Complaint, tx: TransactionContext): Promise<void>;
  existsForBooking(bookingId: string, tx: TransactionContext): Promise<boolean>;
  closeAsRefunded(
    bookingId: string,
    adminId: string,
    resolution: string,
    now: Date,
    tx: TransactionContext,
  ): Promise<void>;
  hasOpenForBooking(bookingId: string): Promise<boolean>;
  openBookingIds(bookingIds: string[]): Promise<Set<string>>;
  findByBooking(bookingId: string): Promise<Complaint | null>;
  findById(id: string, tx?: TransactionContext): Promise<Complaint | null>;
  lockById(id: string, tx: TransactionContext): Promise<void>;
  findPage(filters: ComplaintPageFilters): Promise<Page<Complaint>>;
}

export const COMPLAINT_REPOSITORY = Symbol('COMPLAINT_REPOSITORY');

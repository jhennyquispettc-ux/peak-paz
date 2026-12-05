import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { NewReschedule, Reschedule } from '../../domain/reschedule.js';

export interface RescheduleRepository {
  insert(data: NewReschedule, tx: TransactionContext): Promise<Reschedule>;
  save(reschedule: Reschedule, tx: TransactionContext): Promise<Reschedule>;
  hasPending(bookingId: string, tx: TransactionContext): Promise<boolean>;
  lockForBooking(
    id: string,
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Reschedule | null>;
  listForBooking(bookingId: string): Promise<Reschedule[]>;
  expireDue(now: Date): Promise<number>;
}

export const RESCHEDULE_REPOSITORY = Symbol('RESCHEDULE_REPOSITORY');

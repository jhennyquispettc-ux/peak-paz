import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  NewPayment,
  NewRefund,
  Payment,
  Refund,
} from '../../domain/payment.js';

export interface PaymentRepository {
  insert(data: NewPayment): Promise<Payment>;
  save(payment: Payment, tx?: TransactionContext): Promise<Payment>;
  find(
    id: string,
    bookingId: string,
    tx?: TransactionContext,
  ): Promise<Payment | null>;
  findByBooking(bookingId: string): Promise<Payment[]>;
  findCaptured(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Payment | null>;
  voidPending(bookingId: string, tx?: TransactionContext): Promise<void>;
  insertRefund(data: NewRefund, tx: TransactionContext): Promise<Refund>;
  saveRefund(refund: Refund, tx: TransactionContext): Promise<Refund>;
}

export const PAYMENT_REPOSITORY = Symbol('PAYMENT_REPOSITORY');

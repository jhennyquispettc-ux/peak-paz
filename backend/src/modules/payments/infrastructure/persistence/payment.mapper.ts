import { omit } from '../../../../common/infrastructure/omit.js';
import { toDomainBooking } from '../../../bookings/infrastructure/persistence/booking.mapper.js';
import type { Payment, Payout, Refund } from '../../domain/payment.js';
import { Payment as PaymentOrm } from './payment.entity.js';
import { Payout as PayoutOrm } from './payout.entity.js';
import { Refund as RefundOrm } from './refund.entity.js';

export function toDomainPayment(orm: PaymentOrm): Payment {
  return omit(orm, ['booking']);
}

export function toOrmPayment(payment: Payment): PaymentOrm {
  return Object.assign(
    new PaymentOrm(),
    omit(payment, ['createdAt', 'updatedAt']),
  );
}

export function toDomainRefund(orm: RefundOrm): Refund {
  return omit(orm, ['payment']);
}

export function toOrmRefund(refund: Refund): RefundOrm {
  return Object.assign(new RefundOrm(), omit(refund, ['createdAt']));
}

export function toDomainPayout(orm: PayoutOrm): Payout {
  const payout: Payout = omit(orm, ['booking']);
  if (orm.booking) payout.booking = toDomainBooking(orm.booking);
  return payout;
}

export function toOrmPayout(payout: Payout): PayoutOrm {
  return Object.assign(new PayoutOrm(), omit(payout, ['booking', 'createdAt']));
}

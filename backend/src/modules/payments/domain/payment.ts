import type { Booking } from '../../bookings/domain/booking.js';
import {
  PaymentStatus,
  PayoutStatus,
  RefundReason,
  RefundStatus,
} from './payments.enums.js';

export interface Payment {
  id: string;
  bookingId: string;
  provider: string;
  externalOrderId: string | null;
  externalAuthorizationId: string | null;
  externalCaptureId: string | null;
  amountBob: number;
  chargeCurrency: string;
  exchangeRate: number | null;
  chargedAmount: number | null;
  providerFee: number | null;
  status: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewPayment {
  bookingId: string;
  provider: string;
  amountBob: number;
  chargeCurrency: string;
  exchangeRate: number;
  chargedAmount: number;
  status: PaymentStatus;
}

export interface Refund {
  id: string;
  paymentId: string;
  amount: number;
  reason: RefundReason;
  externalRefundId: string | null;
  status: RefundStatus;
  createdAt: Date;
}

export interface NewRefund {
  paymentId: string;
  amount: number;
  reason: RefundReason;
  status: RefundStatus;
}

export interface RefundOutcome {
  refund: Refund;
  currency: string;
}

export interface Payout {
  id: string;
  bookingId: string;
  booking?: Booking;
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  penaltyDeduction: number;
  netAmount: number;
  status: PayoutStatus;
  paidAt: Date | null;
  createdAt: Date;
}

export interface NewPayout {
  bookingId: string;
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  penaltyDeduction: number;
  netAmount: number;
  status: PayoutStatus;
}

export interface PayoutPageFilters {
  skip: number;
  take: number;
  status?: PayoutStatus;
  guideProfileId?: string;
  agencyId?: string;
}

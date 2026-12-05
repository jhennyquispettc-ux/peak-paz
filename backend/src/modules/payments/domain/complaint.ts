import type { Booking } from '../../bookings/domain/booking.js';

export const ComplaintReason = {
  GENERAL: 'GENERAL',
  NO_SHOW: 'NO_SHOW',
} as const;
export type ComplaintReason =
  (typeof ComplaintReason)[keyof typeof ComplaintReason];

export const ComplaintStatus = {
  OPEN: 'OPEN',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
} as const;
export type ComplaintStatus =
  (typeof ComplaintStatus)[keyof typeof ComplaintStatus];

export interface Complaint {
  id: string;
  bookingId: string;
  booking: Booking;
  description: string;
  reason: ComplaintReason;
  status: ComplaintStatus;
  resolvedById: string | null;
  resolution: string | null;
  refundPercent: number | null;
  deductionAmount: number;
  deductionSettled: number;
  resolvedAt: Date | null;
  createdAt: Date;
}

export interface NewComplaint {
  bookingId: string;
  description: string;
  reason: ComplaintReason;
}

export interface ComplaintPageFilters {
  skip: number;
  take: number;
  status?: ComplaintStatus;
}

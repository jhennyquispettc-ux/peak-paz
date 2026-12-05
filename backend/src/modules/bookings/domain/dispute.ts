import type { Booking } from './booking.js';
import {
  DisputeDecision,
  DisputeParty,
  DisputeReason,
  DisputeStatus,
} from './bookings.enums.js';

export interface Dispute {
  id: string;
  bookingId: string;
  booking?: Booking;
  reason: DisputeReason;
  openedBy: DisputeParty;
  description: string | null;
  status: DisputeStatus;
  decision: DisputeDecision | null;
  resolution: string | null;
  resolvedById: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
}

export interface NewDispute {
  bookingId: string;
  reason: DisputeReason;
  openedBy: DisputeParty;
  description: string | null;
}

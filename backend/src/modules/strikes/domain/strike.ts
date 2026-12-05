import type { Booking } from '../../bookings/domain/booking.js';
import type { GroupDeparture } from '../../group-departures/domain/group-departure.js';
import type { SanctionLevel } from './sanctions.js';
import {
  CancellationDecision,
  CancellationReviewStatus,
  StrikeReason,
  StrikeStatus,
} from './strikes.enums.js';

export interface Strike {
  id: string;
  bookingId: string | null;
  booking?: Booking | null;
  groupDepartureId: string | null;
  groupDeparture?: GroupDeparture | null;
  reason: StrikeReason;
  status: StrikeStatus;
  weight: number;
  expiresAt: Date;
  assignedById: string | null;
  createdAt: Date;
}

export interface NewStrike {
  bookingId: string | null;
  groupDepartureId: string | null;
  reason: StrikeReason;
  weight: number;
  expiresAt: Date;
  assignedById: string;
}

export interface CancellationReview {
  id: string;
  bookingId: string | null;
  booking?: Booking | null;
  groupDepartureId: string | null;
  groupDeparture?: GroupDeparture | null;
  reason: string | null;
  fineBaseAmount: number;
  evidenceUrl: string | null;
  evidencePublicId: string | null;
  status: CancellationReviewStatus;
  decision: CancellationDecision | null;
  fineAmount: number;
  fineSettled: number;
  resolution: string | null;
  resolvedById: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
}

export interface NewCancellationReview {
  bookingId?: string;
  groupDepartureId?: string;
  reason?: string;
  fineBaseAmount: number;
  evidenceUrl: string | null;
  evidencePublicId: string | null;
}

export interface CancellationResolutionRecord {
  status: CancellationReviewStatus;
  decision: CancellationDecision;
  fineAmount: number;
  resolution: string;
  resolvedById: string;
  resolvedAt: Date;
}

export interface ComplaintDeduction {
  id: string;
  deductionAmount: number;
  deductionSettled: number;
  createdAt: Date;
}

export interface SanctionedAccount {
  id: string;
  userId: string;
  hiddenUntil: Date | null;
}

export interface SanctionOutcome {
  userId: string;
  activeStrikes: number;
  level: SanctionLevel;
  hiddenUntil: Date | null;
}

export interface SanctionsSummary {
  activeStrikes: number;
  strikesToHide: number;
  strikesToSuspend: number;
  hiddenUntil: Date | null;
  pendingFines: number;
  strikes: Strike[];
}

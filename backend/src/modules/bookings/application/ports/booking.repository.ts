import type { Page } from '../../../../common/domain/page.js';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  Booking,
  BookingPageFilters,
  BusyWindow,
  NewBooking,
} from '../../domain/booking.js';

export interface BookingRepository {
  insert(data: NewBooking, tx?: TransactionContext): Promise<Booking>;
  save(booking: Booking, tx?: TransactionContext): Promise<Booking>;
  findDetailById(id: string, tx?: TransactionContext): Promise<Booking | null>;
  lockById(id: string, tx: TransactionContext): Promise<Booking | null>;
  existsOpenRequest(
    touristId: string,
    guideProfileId: string,
    tourDate: string,
  ): Promise<boolean>;
  hasBlockingOverlap(
    guideProfileId: string,
    busy: BusyWindow,
    tx: TransactionContext,
  ): Promise<boolean>;
  rejectOverlappingRequests(
    guideProfileId: string,
    busy: BusyWindow,
    exceptId: string,
    reason: string,
    tx: TransactionContext,
  ): Promise<number>;
  findInRange(
    guideProfileId: string,
    from: Date,
    until: Date,
  ): Promise<Booking[]>;
  findFinishedIds(
    now: Date,
    guideCutoff: Date,
    limit: number,
  ): Promise<string[]>;
  findOpenOfSuspendedGuidesIds(now: Date, limit: number): Promise<string[]>;
  findMissedReconfirmationIds(
    now: Date,
    deadlineHours: number,
    limit: number,
  ): Promise<string[]>;
  expireOverdue(now: Date): Promise<number>;
  findPage(filters: BookingPageFilters): Promise<Page<Booking>>;
  seatsTakenByDeparture(
    departureIds: string[],
    tx?: TransactionContext,
  ): Promise<Map<string, number>>;
  findByDeparture(
    departureId: string,
    tx?: TransactionContext,
  ): Promise<Booking[]>;
  existsSeatHolding(
    departureId: string,
    touristId: string,
    tx: TransactionContext,
  ): Promise<boolean>;
}

export const BOOKING_REPOSITORY = Symbol('BOOKING_REPOSITORY');

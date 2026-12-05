import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import { GuideNotFoundError } from '../../../common/domain/catalog-errors.js';
import { bookingNotice } from '../domain/booking-rules.js';
import { bookingEndsAt, bookingStartsAt } from '../domain/booking-schedule.js';
import type { Booking } from '../domain/booking.js';
import {
  BookingStatus,
  DisputeParty,
  DisputeReason,
} from '../domain/bookings.enums.js';
import {
  AlreadyReconfirmedError,
  AlreadyStartedError,
  BookingNotFoundError,
  DisputeAlreadyOpenError,
  InvalidBookingStatusError,
  NoShowReportTooEarlyError,
  ReconfirmationNotOpenError,
  StartWindowClosedError,
} from '../domain/bookings.errors.js';
import type { Dispute } from '../domain/dispute.js';
import {
  canMarkStart,
  canReconfirm,
  canReportNoShow,
  distanceMeters,
} from '../domain/tour-checks.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';
import {
  DISPUTE_REPOSITORY,
  type DisputeRepository,
} from './ports/dispute.repository.js';
import {
  GUIDE_DIRECTORY,
  type GuideDirectory,
} from './ports/guide-directory.port.js';

const STARTABLE = new Set([BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS]);
const BATCH_SIZE = 100;

@Injectable()
export class TourChecksService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(DISPUTE_REPOSITORY) private readonly disputes: DisputeRepository,
    @Inject(GUIDE_DIRECTORY) private readonly guides: GuideDirectory,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async alertMissedReconfirmations(now: Date): Promise<number> {
    const deadlineHours = await this.settings.getNumber(
      'RECONFIRM_DEADLINE_HOURS',
    );
    const ids = await this.bookings.findMissedReconfirmationIds(
      now,
      deadlineHours,
      BATCH_SIZE,
    );
    let alerted = 0;
    for (const id of ids) {
      await this.unitOfWork.run(async (tx) => {
        await this.bookings.lockById(id, tx);
        const booking = await this.bookings.findDetailById(id, tx);
        if (
          !booking ||
          booking.status !== BookingStatus.CONFIRMED ||
          booking.reconfirmedAt ||
          booking.reconfirmationAlertedAt
        ) {
          return;
        }
        booking.reconfirmationAlertedAt = now;
        await this.bookings.save(booking, tx);
        await this.notices.notify(
          tx,
          booking.touristId,
          'RECONFIRMATION_MISSED',
          bookingNotice(booking),
        );
        alerted++;
      });
    }
    return alerted;
  }

  async reconfirm(userId: string, bookingId: string): Promise<Booking> {
    const guideProfileId = await this.profileIdOf(userId);
    const openHours = await this.settings.getNumber('RECONFIRM_OPEN_HOURS');
    await this.unitOfWork.run(async (tx) => {
      const booking = await this.guideBooking(bookingId, guideProfileId, tx);
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      if (booking.reconfirmedAt) throw new AlreadyReconfirmedError();
      const now = this.clock.now();
      if (!canReconfirm(now, bookingStartsAt(booking), openHours)) {
        throw new ReconfirmationNotOpenError();
      }
      booking.reconfirmedAt = now;
      await this.bookings.save(booking, tx);
    });
    return this.detail(bookingId);
  }

  async startByGuide(
    userId: string,
    bookingId: string,
    latitude?: number,
    longitude?: number,
  ): Promise<Booking> {
    const guideProfileId = await this.profileIdOf(userId);
    const [earlyMinutes, graceHours] = await Promise.all([
      this.settings.getNumber('START_EARLY_MIN'),
      this.settings.getNumber('START_CONFIRM_GRACE_HOURS'),
    ]);
    await this.unitOfWork.run(async (tx) => {
      const booking = await this.guideBooking(bookingId, guideProfileId, tx);
      if (booking.guideStartedAt) throw new AlreadyStartedError();
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      const now = this.clock.now();
      if (
        !canMarkStart(
          now,
          bookingStartsAt(booking),
          bookingEndsAt(booking),
          earlyMinutes,
          graceHours,
        )
      ) {
        throw new StartWindowClosedError();
      }
      const hasDispute = await this.disputes.existsForBooking(booking.id, tx);
      if (!hasDispute) booking.status = BookingStatus.IN_PROGRESS;
      booking.guideStartedAt = now;
      if (latitude !== undefined && longitude !== undefined) {
        const route = booking.route!;
        booking.guideStartLatitude = latitude;
        booking.guideStartLongitude = longitude;
        booking.guideStartDistanceM = distanceMeters(
          latitude,
          longitude,
          route.startLatitude,
          route.startLongitude,
        );
      }
      await this.bookings.save(booking, tx);
      if (!hasDispute && !booking.touristStartedAt) {
        await this.notices.notify(
          tx,
          booking.touristId,
          'TOUR_CONFIRM_REMINDER',
          bookingNotice(booking),
        );
      }
    });
    return this.detail(bookingId);
  }

  async startByTourist(touristId: string, bookingId: string): Promise<Booking> {
    const [earlyMinutes, graceHours] = await Promise.all([
      this.settings.getNumber('START_EARLY_MIN'),
      this.settings.getNumber('START_CONFIRM_GRACE_HOURS'),
    ]);
    await this.unitOfWork.run(async (tx) => {
      const booking = await this.touristBooking(bookingId, touristId, tx);
      if (booking.touristStartedAt) throw new AlreadyStartedError();
      if (!STARTABLE.has(booking.status)) {
        throw new InvalidBookingStatusError(booking.status);
      }
      const now = this.clock.now();
      if (
        !canMarkStart(
          now,
          bookingStartsAt(booking),
          bookingEndsAt(booking),
          earlyMinutes,
          graceHours,
        )
      ) {
        throw new StartWindowClosedError();
      }
      booking.touristStartedAt = now;
      await this.bookings.save(booking, tx);
    });
    return this.detail(bookingId);
  }

  async reportNoShow(
    touristId: string,
    bookingId: string,
    description: string,
  ): Promise<Dispute> {
    const [toleranceMinutes, graceHours] = await Promise.all([
      this.settings.getNumber('NO_SHOW_TOLERANCE_MIN'),
      this.settings.getNumber('START_CONFIRM_GRACE_HOURS'),
    ]);
    const disputeId = await this.unitOfWork.run(async (tx) => {
      const booking = await this.touristBooking(bookingId, touristId, tx);
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      if (await this.disputes.existsForBooking(booking.id, tx)) {
        throw new DisputeAlreadyOpenError();
      }
      const now = this.clock.now();
      const startsAt = bookingStartsAt(booking);
      const reportable =
        canReportNoShow(
          now,
          startsAt,
          toleranceMinutes,
          booking.guideStartedAt,
        ) && canMarkStart(now, startsAt, bookingEndsAt(booking), 0, graceHours);
      if (!reportable) throw new NoShowReportTooEarlyError();
      const dispute = await this.disputes.insert(
        {
          bookingId: booking.id,
          reason: DisputeReason.GUIDE_NO_SHOW,
          openedBy: DisputeParty.TOURIST,
          description,
        },
        tx,
      );
      await this.notices.notifyAdmins(tx, 'CASE_OPENED', {
        kind: 'NO_SHOW_CASE',
        code: booking.code,
        section: 'disputas',
      });
      return dispute.id;
    });
    const dispute = await this.disputes.findById(disputeId);
    return dispute!;
  }

  private async guideBooking(
    bookingId: string,
    guideProfileId: string,
    tx: TransactionContext,
  ): Promise<Booking> {
    await this.bookings.lockById(bookingId, tx);
    const booking = await this.bookings.findDetailById(bookingId, tx);
    if (!booking || booking.guideProfileId !== guideProfileId) {
      throw new BookingNotFoundError();
    }
    return booking;
  }

  private async touristBooking(
    bookingId: string,
    touristId: string,
    tx: TransactionContext,
  ): Promise<Booking> {
    await this.bookings.lockById(bookingId, tx);
    const booking = await this.bookings.findDetailById(bookingId, tx);
    if (
      !booking ||
      booking.touristId !== touristId ||
      !booking.guideProfileId
    ) {
      throw new BookingNotFoundError();
    }
    return booking;
  }

  private async profileIdOf(userId: string): Promise<string> {
    const profileId = await this.guides.findProfileIdByUserId(userId);
    if (!profileId) throw new GuideNotFoundError();
    return profileId;
  }

  private async detail(bookingId: string): Promise<Booking> {
    const booking = await this.bookings.findDetailById(bookingId);
    return booking!;
  }
}

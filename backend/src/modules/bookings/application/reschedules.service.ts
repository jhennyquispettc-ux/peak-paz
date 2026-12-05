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
import { addMinutes, laPazInstant } from '../../../common/time/la-paz-time.js';
import { bookingStartsAt } from '../domain/booking-schedule.js';
import { bookingNotice, busyWindow } from '../domain/booking-rules.js';
import type { Booking, TourInterval } from '../domain/booking.js';
import { BookingStatus, RescheduleResponse } from '../domain/bookings.enums.js';
import {
  BookingNotFoundError,
  GuideNotAvailableError,
  InsufficientAdvanceError,
  InvalidBookingStatusError,
  RescheduleAlreadyPendingError,
  RescheduleClosedError,
  RescheduleNotFoundError,
  RescheduleTooLateError,
  SameDateError,
} from '../domain/bookings.errors.js';
import {
  canStillAnswer,
  rescheduleRespondBy,
} from '../domain/reschedule-rules.js';
import type { Reschedule } from '../domain/reschedule.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';
import {
  GUIDE_DIRECTORY,
  type GuideDirectory,
} from './ports/guide-directory.port.js';
import {
  RESCHEDULE_REPOSITORY,
  type RescheduleRepository,
} from './ports/reschedule.repository.js';
import {
  ROUTE_CATALOG,
  type RouteCatalog,
} from './ports/route-catalog.port.js';

export interface ProposeRescheduleInput {
  newDate: string;
  reason: string;
}

@Injectable()
export class ReschedulesService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(RESCHEDULE_REPOSITORY)
    private readonly reschedules: RescheduleRepository,
    @Inject(GUIDE_DIRECTORY) private readonly guides: GuideDirectory,
    @Inject(ROUTE_CATALOG) private readonly routes: RouteCatalog,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  expireDue(now: Date): Promise<number> {
    return this.reschedules.expireDue(now);
  }

  async propose(
    userId: string,
    bookingId: string,
    input: ProposeRescheduleInput,
  ): Promise<Reschedule> {
    const guideProfileId = await this.profileIdOf(userId);
    const [deadlineHours, advanceHours] = await Promise.all([
      this.settings.getNumber('RESCHEDULE_DEADLINE_HOURS'),
      this.settings.getNumber('MIN_ADVANCE_HOURS'),
    ]);

    const id = await this.unitOfWork.run(async (tx) => {
      await this.guides.lockProfile(guideProfileId, tx);
      const booking = await this.lockedBooking(bookingId, tx);
      if (booking.guideProfileId !== guideProfileId) {
        throw new BookingNotFoundError();
      }
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      if (booking.tourDate === input.newDate) throw new SameDateError();
      if (await this.reschedules.hasPending(booking.id, tx)) {
        throw new RescheduleAlreadyPendingError();
      }

      const now = this.clock.now();
      const newStart = laPazInstant(input.newDate, booking.startTime!);
      if (newStart < addMinutes(now, advanceHours * 60)) {
        throw new InsufficientAdvanceError(advanceHours);
      }
      const respondBy = rescheduleRespondBy(
        bookingStartsAt(booking),
        newStart,
        deadlineHours,
      );
      if (!canStillAnswer(now, respondBy)) {
        throw new RescheduleTooLateError(deadlineHours);
      }
      await this.assertGuideFree(booking, input.newDate, tx);

      const reschedule = await this.reschedules.insert(
        {
          bookingId: booking.id,
          previousDate: booking.tourDate!,
          newDate: input.newDate,
          reason: input.reason,
          respondBy,
        },
        tx,
      );
      await this.notices.notify(
        tx,
        booking.touristId,
        'RESCHEDULE_PROPOSED',
        bookingNotice(booking, {
          newDate: input.newDate,
          reason: input.reason,
          respondBy: respondBy.toISOString().slice(0, 16).replace('T', ' '),
        }),
      );
      return reschedule.id;
    });
    return this.findProposal(bookingId, id);
  }

  async accept(
    touristId: string,
    bookingId: string,
    rescheduleId: string,
  ): Promise<Booking> {
    await this.unitOfWork.run(async (tx) => {
      const booking = await this.lockedBooking(bookingId, tx);
      if (booking.touristId !== touristId) throw new BookingNotFoundError();
      const reschedule = await this.openReschedule(rescheduleId, booking, tx);
      await this.guides.lockProfile(booking.guideProfileId!, tx);
      const interval = await this.assertGuideFree(
        booking,
        reschedule.newDate,
        tx,
      );

      booking.tourDate = reschedule.newDate;
      booking.endsAt = interval.endsAt;
      booking.reconfirmedAt = null;
      await this.bookings.save(booking, tx);

      reschedule.response = RescheduleResponse.ACCEPTED;
      reschedule.respondedAt = this.clock.now();
      await this.reschedules.save(reschedule, tx);
      await this.notices.notify(
        tx,
        booking.guideProfile?.userId,
        'RESCHEDULE_ANSWERED',
        bookingNotice(booking, {
          answer: 'RESCHEDULE_ACCEPTED',
          newDate: reschedule.newDate,
        }),
      );
    });
    const booking = await this.bookings.findDetailById(bookingId);
    return booking!;
  }

  async openReschedule(
    rescheduleId: string,
    booking: Booking,
    tx: TransactionContext,
  ): Promise<Reschedule> {
    const reschedule = await this.reschedules.lockForBooking(
      rescheduleId,
      booking.id,
      tx,
    );
    if (!reschedule) throw new RescheduleNotFoundError();
    if (
      reschedule.response !== RescheduleResponse.PENDING ||
      !canStillAnswer(this.clock.now(), reschedule.respondBy)
    ) {
      throw new RescheduleClosedError();
    }
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new InvalidBookingStatusError(booking.status);
    }
    return reschedule;
  }

  async markRejected(
    reschedule: Reschedule,
    booking: Booking,
    now: Date,
    tx: TransactionContext,
  ): Promise<void> {
    reschedule.response = RescheduleResponse.REJECTED;
    reschedule.respondedAt = now;
    await this.reschedules.save(reschedule, tx);
    await this.notices.notify(
      tx,
      booking.guideProfile?.userId,
      'RESCHEDULE_ANSWERED',
      bookingNotice(booking, {
        answer: 'RESCHEDULE_REJECTED',
        newDate: reschedule.newDate,
      }),
    );
  }

  async listForTourist(
    touristId: string,
    bookingId: string,
  ): Promise<Reschedule[]> {
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.touristId !== touristId) {
      throw new BookingNotFoundError();
    }
    return this.reschedules.listForBooking(bookingId);
  }

  async listForGuide(userId: string, bookingId: string): Promise<Reschedule[]> {
    const guideProfileId = await this.profileIdOf(userId);
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.guideProfileId !== guideProfileId) {
      throw new BookingNotFoundError();
    }
    return this.reschedules.listForBooking(bookingId);
  }

  private async findProposal(
    bookingId: string,
    id: string,
  ): Promise<Reschedule> {
    const all = await this.reschedules.listForBooking(bookingId);
    return all.find((item) => item.id === id)!;
  }

  private async assertGuideFree(
    booking: Booking,
    newDate: string,
    tx: TransactionContext,
  ): Promise<TourInterval> {
    const interval = await this.routes.tourInterval(
      booking.routeId!,
      newDate,
      booking.startTime!,
      tx,
    );
    const buffer = await this.settings.getNumber('SCHEDULE_BUFFER_MIN');
    const window = busyWindow(interval, buffer);
    const busy = await this.guides.isBusy(
      booking.guideProfileId!,
      window,
      booking.id,
      tx,
    );
    if (busy) throw new GuideNotAvailableError();
    return interval;
  }

  private async lockedBooking(
    bookingId: string,
    tx: TransactionContext,
  ): Promise<Booking> {
    await this.bookings.lockById(bookingId, tx);
    const booking = await this.bookings.findDetailById(bookingId, tx);
    if (!booking || !booking.guideProfileId) {
      throw new BookingNotFoundError();
    }
    return booking;
  }

  private async profileIdOf(userId: string): Promise<string> {
    const profileId = await this.guides.findProfileIdByUserId(userId);
    if (!profileId) throw new GuideNotFoundError();
    return profileId;
  }
}

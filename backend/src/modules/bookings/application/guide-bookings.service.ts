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
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import { GuideNotFoundError } from '../../../common/domain/catalog-errors.js';
import type { Page } from '../../../common/domain/page.js';
import {
  addDays,
  addMinutes,
  laPazInstant,
} from '../../../common/time/la-paz-time.js';
import { bookingNotice, busyWindow } from '../domain/booking-rules.js';
import type { Booking } from '../domain/booking.js';
import { BookingStatus } from '../domain/bookings.enums.js';
import {
  BookingNotFoundError,
  GuideNotAvailableError,
  InvalidBookingStatusError,
  ResponseWindowClosedError,
} from '../domain/bookings.errors.js';
import type { BookingListQuery } from './booking-requests.service.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';
import {
  GUIDE_DIRECTORY,
  type GuideDirectory,
} from './ports/guide-directory.port.js';
import {
  ROUTE_CATALOG,
  type RouteCatalog,
} from './ports/route-catalog.port.js';

const DISPLACED_REASON =
  'The guide accepted another booking at overlapping times.';

@Injectable()
export class GuideBookingsService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(GUIDE_DIRECTORY) private readonly guides: GuideDirectory,
    @Inject(ROUTE_CATALOG) private readonly routes: RouteCatalog,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(userId: string, query: BookingListQuery): Promise<Page<Booking>> {
    const guideProfileId = await this.profileIdOf(userId);
    return this.bookings.findPage({
      skip: query.skip,
      take: query.take,
      guideProfileId,
      status: query.status,
    });
  }

  async accept(userId: string, bookingId: string): Promise<Booking> {
    const guideProfileId = await this.profileIdOf(userId);
    const paymentMinutes = await this.settings.getNumber('PAYMENT_WINDOW_MIN');
    const bufferMinutes = await this.settings.getNumber('SCHEDULE_BUFFER_MIN');

    await this.unitOfWork.run(async (tx) => {
      await this.guides.lockProfile(guideProfileId, tx);
      const booking = await this.bookings.lockById(bookingId, tx);
      if (!booking || booking.guideProfileId !== guideProfileId) {
        throw new BookingNotFoundError();
      }
      if (booking.status !== BookingStatus.REQUESTED) {
        throw new InvalidBookingStatusError(booking.status);
      }
      const now = this.clock.now();
      if (booking.respondBy && booking.respondBy <= now) {
        throw new ResponseWindowClosedError();
      }

      const route = await this.routes.getRoute(booking.routeId!, tx);
      const busy = busyWindow(
        {
          startsAt: laPazInstant(booking.tourDate!, booking.startTime!),
          endsAt:
            booking.endsAt ??
            laPazInstant(addDays(booking.tourDate!, route.days), '00:00'),
        },
        bufferMinutes,
      );
      const conflict =
        (await this.bookings.hasBlockingOverlap(guideProfileId, busy, tx)) ||
        (await this.guides.hasCommitmentOverlap(guideProfileId, busy, tx));
      if (conflict) throw new GuideNotAvailableError();

      booking.status = BookingStatus.ACCEPTED;
      booking.acceptedAt = now;
      booking.payBy = addMinutes(now, paymentMinutes);
      await this.bookings.save(booking, tx);
      await this.notices.notify(
        tx,
        booking.touristId,
        'BOOKING_ACCEPTED',
        bookingNotice(booking, { route: route.nameEs }),
      );
      await this.bookings.rejectOverlappingRequests(
        guideProfileId,
        busy,
        booking.id,
        DISPLACED_REASON,
        tx,
      );
    });

    return this.getOwn(guideProfileId, bookingId);
  }

  async reject(
    userId: string,
    bookingId: string,
    reason: string | undefined,
  ): Promise<Booking> {
    const guideProfileId = await this.profileIdOf(userId);
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.guideProfileId !== guideProfileId) {
      throw new BookingNotFoundError();
    }
    if (booking.status !== BookingStatus.REQUESTED) {
      throw new InvalidBookingStatusError(booking.status);
    }
    booking.status = BookingStatus.REJECTED;
    booking.cancellationReason = reason ?? null;
    await this.unitOfWork.run(async (tx) => {
      await this.bookings.save(booking, tx);
      await this.notices.notify(
        tx,
        booking.touristId,
        'BOOKING_REJECTED',
        bookingNotice(booking),
      );
    });
    return this.getOwn(guideProfileId, bookingId);
  }

  private async getOwn(
    guideProfileId: string,
    bookingId: string,
  ): Promise<Booking> {
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.guideProfileId !== guideProfileId) {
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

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
import { ADMIN_ROLE, type Viewer } from '../../../common/application/viewer.js';
import {
  RouteNotFoundError,
  StartTimeOutsideWindowError,
} from '../../../common/domain/catalog-errors.js';
import type { Page } from '../../../common/domain/page.js';
import type { RouteRules } from '../../../common/domain/references.js';
import {
  addMinutes,
  laPazInstant,
  toMinutes,
  weekdayOf,
} from '../../../common/time/la-paz-time.js';
import { generateBookingCode } from '../domain/booking-code.js';
import { bookingNotice, busyWindow } from '../domain/booking-rules.js';
import type { Booking, TourInterval } from '../domain/booking.js';
import {
  BookingSource,
  BookingStatus,
  BookingType,
} from '../domain/bookings.enums.js';
import {
  BookingAlreadyRequestedError,
  BookingNotFoundError,
  GuideNotAuthorizedForRouteError,
  GuideNotAvailableError,
  InsufficientAdvanceError,
  TooManyPeopleError,
} from '../domain/bookings.errors.js';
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

export interface CreateBookingInput {
  routeId: string;
  guideProfileId: string;
  tourDate: string;
  startTime: string;
  peopleCount: number;
}

export interface BookingListQuery {
  skip: number;
  take: number;
  status?: BookingStatus;
}

export interface ViewedBooking {
  booking: Booking;
  providerView: boolean;
}

@Injectable()
export class BookingRequestsService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(ROUTE_CATALOG) private readonly routes: RouteCatalog,
    @Inject(GUIDE_DIRECTORY) private readonly guides: GuideDirectory,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(touristId: string, input: CreateBookingInput): Promise<Booking> {
    const route = await this.routes.findPublished(input.routeId);
    if (!route?.isPublished) throw new RouteNotFoundError();

    await this.assertPeopleCount(route, input.peopleCount);
    this.assertStartWindow(route, input.startTime);
    await this.assertAdvance(input.tourDate, input.startTime);
    const interval = await this.assertGuideAvailable(route, input);

    if (
      await this.bookings.existsOpenRequest(
        touristId,
        input.guideProfileId,
        input.tourDate,
      )
    ) {
      throw new BookingAlreadyRequestedError();
    }

    const responseMinutes = await this.settings.getNumber(
      'RESPONSE_WINDOW_MIN',
    );
    const respondBy = addMinutes(this.clock.now(), responseMinutes);
    const guideUserId = await this.guides.findUserIdByProfileId(
      input.guideProfileId,
    );
    const saved = await this.unitOfWork.run(async (tx) => {
      const created = await this.bookings.insert(
        {
          code: generateBookingCode(),
          type: BookingType.PRIVATE,
          source: BookingSource.WEB,
          touristId,
          guideProfileId: input.guideProfileId,
          routeId: route.id,
          tourDate: input.tourDate,
          startTime: input.startTime,
          endsAt: interval.endsAt,
          peopleCount: input.peopleCount,
          totalAmount: route.privatePrice,
          status: BookingStatus.REQUESTED,
          respondBy,
        },
        tx,
      );
      await this.notices.notify(
        tx,
        guideUserId,
        'BOOKING_REQUESTED',
        bookingNotice(created, { route: route.nameEs }),
      );
      return created;
    });
    return this.getForTourist(touristId, saved.id);
  }

  async listMine(
    touristId: string,
    query: BookingListQuery,
  ): Promise<Page<Booking>> {
    return this.bookings.findPage({
      skip: query.skip,
      take: query.take,
      touristId,
      status: query.status,
    });
  }

  async getForViewer(viewer: Viewer, id: string): Promise<ViewedBooking> {
    const booking = await this.bookings.findDetailById(id);
    if (!booking) throw new BookingNotFoundError();

    if (viewer.role === ADMIN_ROLE) return { booking, providerView: false };
    if (booking.touristId === viewer.id) {
      return { booking, providerView: false };
    }
    if (
      booking.guideProfile?.userId === viewer.id ||
      booking.groupDeparture?.agency?.userId === viewer.id
    ) {
      return { booking, providerView: true };
    }
    throw new BookingNotFoundError();
  }

  private async getForTourist(touristId: string, id: string): Promise<Booking> {
    const booking = await this.bookings.findDetailById(id);
    if (!booking || booking.touristId !== touristId) {
      throw new BookingNotFoundError();
    }
    return booking;
  }

  private async assertPeopleCount(route: RouteRules, people: number) {
    const platformMax = await this.settings.getNumber('PRIVATE_MAX_PEOPLE');
    const max = Math.min(route.privateMaxPeople, platformMax);
    if (people > max) throw new TooManyPeopleError(max);
  }

  private assertStartWindow(route: RouteRules, startTime: string) {
    const from = route.startTimeFrom.slice(0, 5);
    const to = route.startTimeTo.slice(0, 5);
    const start = toMinutes(startTime);
    if (start < toMinutes(from) || start > toMinutes(to)) {
      throw new StartTimeOutsideWindowError(from, to);
    }
  }

  private async assertAdvance(tourDate: string, startTime: string) {
    const hours = await this.settings.getNumber('MIN_ADVANCE_HOURS');
    const earliest = addMinutes(this.clock.now(), hours * 60);
    if (laPazInstant(tourDate, startTime) < earliest) {
      throw new InsufficientAdvanceError(hours);
    }
  }

  private async assertGuideAvailable(
    route: RouteRules,
    input: CreateBookingInput,
  ): Promise<TourInterval> {
    const authorized = await this.guides.isApprovedForRoute(
      route.id,
      input.guideProfileId,
    );
    if (!authorized) throw new GuideNotAuthorizedForRouteError();

    const interval = await this.routes.tourInterval(
      route.id,
      input.tourDate,
      input.startTime,
    );
    const buffer = await this.settings.getNumber('SCHEDULE_BUFFER_MIN');
    const available = await this.guides.isAvailableAt(
      route.id,
      input.guideProfileId,
      {
        date: input.tourDate,
        weekday: weekdayOf(input.tourDate),
        startTime: input.startTime,
        ...busyWindow(interval, buffer),
      },
    );
    if (!available) throw new GuideNotAvailableError();
    return interval;
  }
}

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
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import { bookingNotice, RUNNING_STATUSES } from '../domain/booking-rules.js';
import { bookingEndsAt, bookingStartsAt } from '../domain/booking-schedule.js';
import { TourHelpStatus } from '../domain/bookings.enums.js';
import {
  BookingNotFoundError,
  InvalidBookingStatusError,
  TourHelpAlreadyAttendedError,
  TourHelpAlreadyOpenError,
  TourHelpNotFoundError,
  TourHelpWindowClosedError,
} from '../domain/bookings.errors.js';
import { canAskForHelp } from '../domain/tour-checks.js';
import type { TourHelpRequest } from '../domain/tour-help-request.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';
import {
  TOUR_HELP_REPOSITORY,
  type TourHelpRepository,
} from './ports/tour-help.repository.js';

export interface TourHelpQuery {
  skip: number;
  take: number;
  status?: TourHelpStatus;
}

@Injectable()
export class TourHelpService {
  constructor(
    @Inject(TOUR_HELP_REPOSITORY) private readonly requests: TourHelpRepository,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async ask(
    touristId: string,
    bookingId: string,
    description: string,
  ): Promise<TourHelpRequest> {
    const id = await this.unitOfWork.run(async (tx) => {
      await this.bookings.lockById(bookingId, tx);
      const booking = await this.bookings.findDetailById(bookingId, tx);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      if (!RUNNING_STATUSES.has(booking.status)) {
        throw new InvalidBookingStatusError(booking.status);
      }
      if (
        !canAskForHelp(
          this.clock.now(),
          bookingStartsAt(booking),
          bookingEndsAt(booking),
        )
      ) {
        throw new TourHelpWindowClosedError();
      }
      if (await this.requests.hasOpen(booking.id, tx)) {
        throw new TourHelpAlreadyOpenError();
      }
      const help = await this.requests.insert(
        { bookingId: booking.id, description },
        tx,
      );
      await this.notices.notifyAdmins(tx, 'CASE_OPENED', {
        kind: 'HELP_CASE',
        code: booking.code,
        section: 'ayuda',
      });
      return help.id;
    });
    const help = await this.requests.findById(id);
    return help!;
  }

  async listForTourist(
    touristId: string,
    bookingId: string,
  ): Promise<TourHelpRequest[]> {
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.touristId !== touristId) {
      throw new BookingNotFoundError();
    }
    return this.requests.findByBooking(bookingId);
  }

  list(query: TourHelpQuery): Promise<Page<TourHelpRequest>> {
    return this.requests.findPage({
      skip: query.skip,
      take: query.take,
      status: query.status,
    });
  }

  async attend(
    adminId: string,
    id: string,
    note: string,
  ): Promise<TourHelpRequest> {
    await this.unitOfWork.run(async (tx) => {
      await this.requests.lockById(id, tx);
      const help = await this.requests.findById(id, tx);
      if (!help) throw new TourHelpNotFoundError();
      if (help.status !== TourHelpStatus.OPEN) {
        throw new TourHelpAlreadyAttendedError();
      }
      help.status = TourHelpStatus.ATTENDED;
      help.adminNote = note;
      help.attendedById = adminId;
      help.attendedAt = this.clock.now();
      await this.requests.save(help, tx);
      await this.notices.notify(
        tx,
        help.booking!.touristId,
        'HELP_ATTENDED',
        bookingNotice(help.booking!, { note }),
      );
    });
    const help = await this.requests.findById(id);
    return help!;
  }
}

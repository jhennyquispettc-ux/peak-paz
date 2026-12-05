import { Inject, Injectable } from '@nestjs/common';
import {
  APP_LOGGER,
  type AppLogger,
} from '../../../common/application/ports/app-logger.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import { bookingStartsAt } from '../../bookings/domain/booking-schedule.js';
import { BookingStatus } from '../../bookings/domain/bookings.enums.js';
import { RefundReason } from '../domain/payments.enums.js';
import { BookingCancellationService } from './booking-cancellation.service.js';

const BATCH_SIZE = 100;
const OPEN_STATUSES = new Set([
  BookingStatus.REQUESTED,
  BookingStatus.ACCEPTED,
  BookingStatus.CONFIRMED,
]);
const REASON = 'El guía fue suspendido por la plataforma';

@Injectable()
export class SuspendedGuideBookingsService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    private readonly cancellations: BookingCancellationService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  async cancelOpenBookings(now: Date): Promise<number> {
    const ids = await this.bookings.findOpenOfSuspendedGuidesIds(
      now,
      BATCH_SIZE,
    );
    let cancelled = 0;
    for (const id of ids) {
      await this.unitOfWork.run(async (tx) => {
        await this.bookings.lockById(id, tx);
        const booking = await this.bookings.findDetailById(id, tx);
        if (!booking || !OPEN_STATUSES.has(booking.status)) return;
        if (bookingStartsAt(booking) <= now) return;
        await this.cancellations.cancelForProvider(
          booking,
          BookingStatus.CANCELLED_BY_PROVIDER,
          RefundReason.PROVIDER_CANCELLATION,
          REASON,
          now,
          tx,
        );
        cancelled++;
      });
    }
    if (cancelled > 0) {
      this.logger.log(
        `${cancelled} bookings of suspended guides cancelled`,
        SuspendedGuideBookingsService.name,
      );
    }
    return cancelled;
  }
}

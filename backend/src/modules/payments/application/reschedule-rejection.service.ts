import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import { ReschedulesService } from '../../bookings/application/reschedules.service.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import { BookingNotFoundError } from '../../bookings/domain/bookings.errors.js';
import { RefundReason } from '../domain/payments.enums.js';
import {
  BookingCancellationService,
  type CancellationResult,
} from './booking-cancellation.service.js';
import {
  CANCELLATION_CASES,
  type CancellationCases,
} from './ports/sanctions.port.js';

@Injectable()
export class RescheduleRejectionService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    private readonly reschedules: ReschedulesService,
    private readonly cancellations: BookingCancellationService,
    @Inject(CANCELLATION_CASES) private readonly cases: CancellationCases,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async reject(
    touristId: string,
    bookingId: string,
    rescheduleId: string,
  ): Promise<CancellationResult> {
    const outcome = await this.unitOfWork.run(async (tx) => {
      await this.bookings.lockById(bookingId, tx);
      const booking = await this.bookings.findDetailById(bookingId, tx);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      const reschedule = await this.reschedules.openReschedule(
        rescheduleId,
        booking,
        tx,
      );
      const now = this.clock.now();
      const refund = await this.cancellations.cancelByProviderWithRefund(
        booking,
        RefundReason.RESCHEDULE_REJECTED,
        `El turista rechazó el cambio de fecha. Motivo del guía: ${reschedule.reason}`,
        now,
        tx,
      );
      await this.reschedules.markRejected(reschedule, booking, now, tx);
      const review = await this.cases.openForBooking(booking, null, tx);
      return { refund, reviewId: review.id };
    });

    const booking = await this.bookings.findDetailById(bookingId);
    return {
      booking: booking!,
      refund: outcome.refund,
      reviewId: outcome.reviewId,
    };
  }
}

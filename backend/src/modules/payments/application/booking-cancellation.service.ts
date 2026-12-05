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
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  bookingNotice,
  providerUserIdOf,
} from '../../bookings/domain/booking-rules.js';
import { bookingStartsAt } from '../../bookings/domain/booking-schedule.js';
import type { Booking } from '../../bookings/domain/booking.js';
import {
  BookingSource,
  BookingStatus,
} from '../../bookings/domain/bookings.enums.js';
import {
  BookingNotFoundError,
  InvalidBookingStatusError,
} from '../../bookings/domain/bookings.errors.js';
import { reconfirmationMissed } from '../../bookings/domain/tour-checks.js';
import {
  retainedAmount,
  touristRefundPercent,
} from '../domain/cancellation-policy.js';
import { round2 } from '../domain/money.js';
import type { RefundOutcome } from '../domain/payment.js';
import {
  PaymentStatus,
  RefundReason,
  RefundStatus,
} from '../domain/payments.enums.js';
import { TourAlreadyStartedError } from '../domain/payments.errors.js';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './ports/payment-gateway.port.js';
import {
  PAYMENT_REPOSITORY,
  type PaymentRepository,
} from './ports/payment.repository.js';
import {
  PROVIDER_DIRECTORY,
  type ProviderDirectory,
} from './ports/provider-directory.port.js';
import {
  CANCELLATION_CASES,
  type CancellationCases,
} from './ports/sanctions.port.js';
import { PayoutsService } from './payouts.service.js';

const UNPAID_STATUSES = new Set([
  BookingStatus.REQUESTED,
  BookingStatus.ACCEPTED,
]);

export interface CancellationPreview {
  cancellable: boolean;
  paid: boolean;
  refundPercent: number;
  refundAmount: number;
  retainedAmount: number;
  guideMissedReconfirmation: boolean;
}

export interface CancellationResult {
  booking: Booking;
  refund: RefundOutcome | null;
  reviewId: string | null;
}

@Injectable()
export class BookingCancellationService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(PAYMENT_REPOSITORY) private readonly payments: PaymentRepository,
    @Inject(PROVIDER_DIRECTORY) private readonly providers: ProviderDirectory,
    private readonly payouts: PayoutsService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(CANCELLATION_CASES) private readonly cases: CancellationCases,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private refundRules() {
    return Promise.all([
      this.settings.getNumber('REFUND_MIN_DAYS'),
      this.settings.getNumber('REFUND_PARTIAL_MIN_DAYS'),
      this.settings.getNumber('REFUND_PARTIAL_PERCENT'),
      this.settings.getNumber('RECONFIRM_DEADLINE_HOURS'),
    ]);
  }

  async previewForTourist(
    touristId: string,
    bookingId: string,
  ): Promise<CancellationPreview> {
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.touristId !== touristId) {
      throw new BookingNotFoundError();
    }
    const empty = {
      refundPercent: 0,
      refundAmount: 0,
      retainedAmount: 0,
      guideMissedReconfirmation: false,
    };
    if (UNPAID_STATUSES.has(booking.status)) {
      return { cancellable: true, paid: false, ...empty };
    }
    const now = this.clock.now();
    const startsAt = bookingStartsAt(booking);
    if (booking.status !== BookingStatus.CONFIRMED || startsAt <= now) {
      return { cancellable: false, paid: true, ...empty };
    }
    const [fullDays, partialDays, partialPercent, deadlineHours] =
      await this.refundRules();
    const guideMissedReconfirmation =
      booking.guideProfileId !== null &&
      reconfirmationMissed(now, startsAt, deadlineHours, booking.reconfirmedAt);
    const refundPercent = touristRefundPercent({
      startsAt,
      now,
      fullDays,
      partialDays,
      partialPercent,
      guideMissedReconfirmation,
    });
    const retained = retainedAmount(booking.totalAmount, refundPercent);
    return {
      cancellable: true,
      paid: true,
      refundPercent,
      refundAmount: round2(booking.totalAmount - retained),
      retainedAmount: retained,
      guideMissedReconfirmation,
    };
  }

  async cancelByTourist(
    touristId: string,
    bookingId: string,
    reason: string | undefined,
  ): Promise<CancellationResult> {
    const [fullDays, partialDays, partialPercent, deadlineHours] =
      await this.refundRules();

    const outcome = await this.unitOfWork.run(async (tx) => {
      await this.bookings.lockById(bookingId, tx);
      const booking = await this.bookings.findDetailById(bookingId, tx);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      const now = this.clock.now();

      if (UNPAID_STATUSES.has(booking.status)) {
        await this.close(
          booking,
          BookingStatus.CANCELLED_BY_TOURIST,
          reason,
          now,
          tx,
          { userId: providerUserIdOf(booking), refunded: false },
        );
        return null;
      }
      this.assertConfirmedAndNotStarted(booking, now);

      const startsAt = bookingStartsAt(booking);
      const guideMissedReconfirmation =
        booking.guideProfileId !== null &&
        reconfirmationMissed(
          now,
          startsAt,
          deadlineHours,
          booking.reconfirmedAt,
        );
      const refundPercent = touristRefundPercent({
        startsAt,
        now,
        fullDays,
        partialDays,
        partialPercent,
        guideMissedReconfirmation,
      });
      const refund =
        refundPercent > 0
          ? await this.refundCapture(
              booking,
              RefundReason.TOURIST_CANCELLATION,
              tx,
              refundPercent,
            )
          : null;
      await this.close(
        booking,
        BookingStatus.CANCELLED_BY_TOURIST,
        reason,
        now,
        tx,
        {
          userId: providerUserIdOf(booking),
          refunded: refundPercent >= 100,
          partial: refundPercent > 0 && refundPercent < 100,
        },
      );
      if (refundPercent < 100) {
        await this.payouts.createForBooking(
          booking,
          tx,
          retainedAmount(booking.totalAmount, refundPercent),
        );
      }
      return refund;
    });

    return this.result(bookingId, outcome, null);
  }

  async cancelByGuide(
    userId: string,
    bookingId: string,
    reason: string,
    weather: boolean,
    evidence?: UploadedFileData,
  ): Promise<CancellationResult> {
    const profileId = await this.providers.findGuideProfileIdByUserId(userId);
    if (!profileId) throw new GuideNotFoundError();
    const status = weather
      ? BookingStatus.CANCELLED_WEATHER
      : BookingStatus.CANCELLED_BY_PROVIDER;

    const stored = await this.cases.storeEvidence(profileId, evidence);
    let reviewId: string | null = null;
    let outcome: RefundOutcome | null;
    try {
      outcome = await this.unitOfWork.run(async (tx) => {
        await this.bookings.lockById(bookingId, tx);
        const booking = await this.bookings.findDetailById(bookingId, tx);
        if (!booking || booking.guideProfileId !== profileId) {
          throw new BookingNotFoundError();
        }
        const now = this.clock.now();

        let refund: RefundOutcome | null = null;
        if (booking.status !== BookingStatus.ACCEPTED) {
          this.assertConfirmedAndNotStarted(booking, now);
          refund = await this.refundCapture(
            booking,
            weather ? RefundReason.WEATHER : RefundReason.PROVIDER_CANCELLATION,
            tx,
          );
        }
        await this.close(booking, status, reason, now, tx, {
          userId: booking.touristId,
          refunded: refund !== null,
        });
        const review = await this.cases.openForBooking(booking, stored, tx);
        reviewId = review.id;
        return refund;
      });
    } catch (error) {
      await this.cases.discardEvidence(stored);
      throw error;
    }
    return this.result(bookingId, outcome, reviewId);
  }

  async cancelForProvider(
    booking: Booking,
    status: BookingStatus,
    refundReason: RefundReason,
    reason: string,
    now: Date,
    tx: TransactionContext,
  ): Promise<boolean> {
    const refunded =
      (booking.status === BookingStatus.CONFIRMED ||
        booking.status === BookingStatus.IN_PROGRESS) &&
      booking.source === BookingSource.WEB;
    if (refunded) await this.refundCapture(booking, refundReason, tx);
    await this.close(booking, status, reason, now, tx, {
      userId: booking.touristId,
      refunded,
    });
    return refunded;
  }

  async cancelByProviderWithRefund(
    booking: Booking,
    refundReason: RefundReason,
    reason: string,
    now: Date,
    tx: TransactionContext,
  ): Promise<RefundOutcome | null> {
    const outcome =
      booking.source === BookingSource.WEB
        ? await this.refundCapture(booking, refundReason, tx)
        : null;
    await this.close(
      booking,
      BookingStatus.CANCELLED_BY_PROVIDER,
      reason,
      now,
      tx,
    );
    return outcome;
  }

  async refundShare(
    booking: Booking,
    percent: number,
    reason: RefundReason,
    tx: TransactionContext,
  ): Promise<RefundOutcome | null> {
    if (percent <= 0 || booking.source !== BookingSource.WEB) return null;
    return this.refundCapture(booking, reason, tx, percent);
  }

  private assertConfirmedAndNotStarted(booking: Booking, now: Date): void {
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new InvalidBookingStatusError(booking.status);
    }
    if (bookingStartsAt(booking) <= now) {
      throw new TourAlreadyStartedError();
    }
  }

  private async refundCapture(
    booking: Booking,
    reason: RefundReason,
    tx: TransactionContext,
    percent = 100,
  ): Promise<RefundOutcome> {
    const payment = await this.payments.findCaptured(booking.id, tx);
    if (!payment?.externalCaptureId || payment.chargedAmount === null) {
      throw new InvalidBookingStatusError(booking.status);
    }
    const amount = round2((payment.chargedAmount * percent) / 100);
    const refund = await this.payments.insertRefund(
      {
        paymentId: payment.id,
        amount,
        reason,
        status: RefundStatus.PENDING,
      },
      tx,
    );

    const result = await this.gateway.refund({
      captureId: payment.externalCaptureId,
      amount,
      currency: payment.chargeCurrency,
      requestId: refund.id,
    });
    refund.externalRefundId = result.refundId;
    refund.status = result.completed
      ? RefundStatus.COMPLETED
      : RefundStatus.PENDING;
    await this.payments.saveRefund(refund, tx);

    if (percent >= 100) {
      payment.status = PaymentStatus.REFUNDED;
      await this.payments.save(payment, tx);
    }
    return { refund, currency: payment.chargeCurrency };
  }

  private async close(
    booking: Booking,
    status: BookingStatus,
    reason: string | undefined,
    now: Date,
    tx: TransactionContext,
    notice?: { userId: string | null; refunded: boolean; partial?: boolean },
  ): Promise<void> {
    if (notice) {
      await this.notices.notify(
        tx,
        notice.userId,
        'BOOKING_CANCELLED',
        bookingNotice(booking, {
          reason: reason ?? '',
          refund: notice.refunded
            ? 'FULL_REFUND'
            : notice.partial
              ? 'PARTIAL_REFUND'
              : 'NO_REFUND',
        }),
      );
    }
    booking.status = status;
    booking.cancelledAt = now;
    booking.cancellationReason = reason ?? null;
    await this.bookings.save(booking, tx);
    await this.payments.voidPending(booking.id, tx);
  }

  private async result(
    bookingId: string,
    outcome: RefundOutcome | null,
    reviewId: string | null,
  ): Promise<CancellationResult> {
    const booking = await this.bookings.findDetailById(bookingId);
    return { booking: booking!, refund: outcome, reviewId };
  }
}

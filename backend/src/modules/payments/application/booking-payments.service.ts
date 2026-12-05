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
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  bookingNotice,
  providerUserIdOf,
} from '../../bookings/domain/booking-rules.js';
import type { Booking } from '../../bookings/domain/booking.js';
import { BookingStatus } from '../../bookings/domain/bookings.enums.js';
import {
  BookingNotFoundError,
  InvalidBookingStatusError,
} from '../../bookings/domain/bookings.errors.js';
import { toChargeAmount } from '../domain/money.js';
import type { Payment } from '../domain/payment.js';
import {
  PaymentNotFoundError,
  PaymentWindowClosedError,
} from '../domain/payments.errors.js';
import { PaymentStatus } from '../domain/payments.enums.js';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './ports/payment-gateway.port.js';
import {
  PAYMENT_REPOSITORY,
  type PaymentRepository,
} from './ports/payment.repository.js';
import {
  PAYMENT_TERMS,
  type PaymentTerms,
} from './ports/provider-directory.port.js';

const CHARGE_CURRENCY = 'USD';

export type StartedPayment = Payment & { approveUrl: string };

@Injectable()
export class BookingPaymentsService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(PAYMENT_REPOSITORY) private readonly payments: PaymentRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(PAYMENT_TERMS) private readonly terms: PaymentTerms,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async start(
    touristId: string,
    bookingId: string,
    ip: string | undefined,
  ): Promise<StartedPayment> {
    const booking = await this.findTouristBooking(touristId, bookingId);
    this.assertPayable(booking, this.clock.now());

    const bobPerUsd = await this.settings.getNumber('BOB_PER_USD');
    await this.payments.voidPending(booking.id);

    const payment = await this.payments.insert({
      bookingId: booking.id,
      provider: this.gateway.name,
      amountBob: booking.totalAmount,
      chargeCurrency: CHARGE_CURRENCY,
      exchangeRate: bobPerUsd,
      chargedAmount: toChargeAmount(booking.totalAmount, bobPerUsd),
      status: PaymentStatus.PENDING,
    });

    const order = await this.gateway.createOrder({
      reference: booking.code,
      description: `Peak Paz ${booking.code}: ${(booking.route ?? booking.groupDeparture?.route)?.nameEs ?? 'tour'}`,
      amount: payment.chargedAmount!,
      currency: CHARGE_CURRENCY,
      requestId: payment.id,
    });
    payment.externalOrderId = order.orderId;
    await this.payments.save(payment);

    booking.termsVersion = this.terms.version;
    booking.termsAcceptedAt = this.clock.now();
    booking.termsAcceptedIp = ip?.slice(0, 45) ?? null;
    await this.bookings.save(booking);

    return { ...payment, approveUrl: order.approveUrl };
  }

  async capture(
    touristId: string,
    bookingId: string,
    paymentId: string,
  ): Promise<Payment> {
    return this.unitOfWork.run(async (tx) => {
      const booking = await this.bookings.lockById(bookingId, tx);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      const payment = await this.payments.find(paymentId, bookingId, tx);
      if (!payment) throw new PaymentNotFoundError();

      if (
        payment.status === PaymentStatus.CAPTURED &&
        booking.status === BookingStatus.CONFIRMED
      ) {
        return payment;
      }
      if (
        payment.status !== PaymentStatus.PENDING ||
        !payment.externalOrderId
      ) {
        throw new InvalidBookingStatusError(payment.status);
      }
      const now = this.clock.now();
      this.assertPayable(booking, now);

      const result = await this.gateway.captureOrder(
        payment.externalOrderId,
        payment.id,
      );
      payment.status = PaymentStatus.CAPTURED;
      payment.externalCaptureId = result.captureId;
      payment.providerFee = result.fee;
      await this.payments.save(payment, tx);

      booking.status = BookingStatus.CONFIRMED;
      booking.confirmedAt = now;
      await this.bookings.save(booking, tx);
      const detail = await this.bookings.findDetailById(booking.id, tx);
      await this.notices.notify(
        tx,
        detail!.touristId,
        'BOOKING_CONFIRMED',
        bookingNotice(detail!),
      );
      await this.notices.notify(
        tx,
        providerUserIdOf(detail!),
        'NEW_PAID_BOOKING',
        bookingNotice(detail!),
      );
      return payment;
    });
  }

  async listForBooking(viewer: Viewer, bookingId: string): Promise<Payment[]> {
    const booking = await this.bookings.findDetailById(bookingId);
    const allowed =
      booking &&
      (viewer.role === ADMIN_ROLE || booking.touristId === viewer.id);
    if (!allowed) throw new BookingNotFoundError();
    return this.payments.findByBooking(bookingId);
  }

  private async findTouristBooking(
    touristId: string,
    bookingId: string,
  ): Promise<Booking> {
    const booking = await this.bookings.findDetailById(bookingId);
    if (!booking || booking.touristId !== touristId) {
      throw new BookingNotFoundError();
    }
    return booking;
  }

  private assertPayable(booking: Booking, now: Date): void {
    if (booking.status === BookingStatus.EXPIRED) {
      throw new PaymentWindowClosedError();
    }
    if (booking.status !== BookingStatus.ACCEPTED) {
      throw new InvalidBookingStatusError(booking.status);
    }
    if (!booking.payBy || booking.payBy <= now) {
      throw new PaymentWindowClosedError();
    }
  }
}

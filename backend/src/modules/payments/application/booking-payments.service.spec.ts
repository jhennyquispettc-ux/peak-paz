import type { BookingRepository } from '../../bookings/application/ports/booking.repository.js';
import type { Booking } from '../../bookings/domain/booking.js';
import { BookingStatus } from '../../bookings/domain/bookings.enums.js';
import {
  BookingNotFoundError,
  InvalidBookingStatusError,
} from '../../bookings/domain/bookings.errors.js';
import type { NewPayment, Payment } from '../domain/payment.js';
import { PaymentStatus } from '../domain/payments.enums.js';
import { PaymentWindowClosedError } from '../domain/payments.errors.js';
import { BookingPaymentsService } from './booking-payments.service.js';
import type { PaymentGateway } from './ports/payment-gateway.port.js';
import type { PaymentRepository } from './ports/payment.repository.js';

const NOW = new Date('2026-12-01T12:00:00Z');

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'booking-1',
    code: 'PP-AAAA2222',
    touristId: 'tourist-1',
    status: BookingStatus.ACCEPTED,
    totalAmount: 696,
    payBy: new Date('2026-12-01T13:00:00Z'),
    route: { nameEs: 'Choro' },
    guideProfile: { id: 'guide-1', userId: 'guide-user' },
    ...overrides,
  } as Booking;
}

function build(current: Booking | null) {
  const notified: string[] = [];
  const saved: Booking[] = [];
  const payments: Payment[] = [];
  const bookings = {
    findDetailById: () => Promise.resolve(current),
    lockById: () => Promise.resolve(current),
    save: (value: Booking) => {
      saved.push({ ...value });
      return Promise.resolve(value);
    },
  } as unknown as BookingRepository;
  const repository = {
    voidPending: () => Promise.resolve(),
    insert: (data: NewPayment) => {
      const payment = { id: 'payment-1', ...data } as Payment;
      payments.push(payment);
      return Promise.resolve(payment);
    },
    save: (payment: Payment) => Promise.resolve(payment),
    find: () => Promise.resolve(payments[0] ?? null),
  } as unknown as PaymentRepository;
  const gateway: PaymentGateway = {
    name: 'FAKE',
    createOrder: () =>
      Promise.resolve({ orderId: 'ORDER-1', approveUrl: 'https://pay.test/1' }),
    captureOrder: () => Promise.resolve({ captureId: 'CAPTURE-1', fee: 1.5 }),
    refund: () => Promise.resolve({ refundId: 'REFUND-1', completed: true }),
  };
  const service = new BookingPaymentsService(
    bookings,
    repository,
    gateway,
    { getNumber: () => Promise.resolve(6.96) },
    { version: '2026-1' },
    {
      notify: (_tx, userId, kind) => {
        notified.push(`${kind}:${userId}`);
        return Promise.resolve();
      },
      notifyAdmins: () => Promise.resolve(),
    },
    { run: <T>(work: (tx: object) => Promise<T>) => work({}) },
    { now: () => NOW },
  );
  return { service, saved, payments, notified };
}

describe('BookingPaymentsService', () => {
  it('starts a dollar order and records the accepted terms', async () => {
    const { service, saved } = build(booking());

    const started = await service.start(
      'tourist-1',
      'booking-1',
      '203.0.113.9',
    );

    expect(started.approveUrl).toBe('https://pay.test/1');
    expect(started.externalOrderId).toBe('ORDER-1');
    expect(started.chargeCurrency).toBe('USD');
    expect(started.chargedAmount).toBe(100);
    expect(saved[0]).toMatchObject({
      termsVersion: '2026-1',
      termsAcceptedAt: NOW,
      termsAcceptedIp: '203.0.113.9',
    });
  });

  it('refuses to pay after the payment window closed', async () => {
    const { service } = build(
      booking({ payBy: new Date('2026-12-01T11:00:00Z') }),
    );
    await expect(
      service.start('tourist-1', 'booking-1', undefined),
    ).rejects.toBeInstanceOf(PaymentWindowClosedError);
  });

  it('refuses a booking that is not waiting for payment', async () => {
    const { service } = build(booking({ status: BookingStatus.REQUESTED }));
    await expect(
      service.start('tourist-1', 'booking-1', undefined),
    ).rejects.toBeInstanceOf(InvalidBookingStatusError);
  });

  it('hides the booking of another tourist', async () => {
    const { service } = build(booking());
    await expect(
      service.start('tourist-2', 'booking-1', undefined),
    ).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it('captures the order, confirms the booking and notifies both parties', async () => {
    const { service, saved, notified } = build(booking());
    await service.start('tourist-1', 'booking-1', undefined);

    const payment = await service.capture(
      'tourist-1',
      'booking-1',
      'payment-1',
    );

    expect(payment.status).toBe(PaymentStatus.CAPTURED);
    expect(payment.externalCaptureId).toBe('CAPTURE-1');
    expect(payment.providerFee).toBe(1.5);
    expect(saved.at(-1)).toMatchObject({
      status: BookingStatus.CONFIRMED,
      confirmedAt: NOW,
    });
    expect(notified).toEqual([
      'BOOKING_CONFIRMED:tourist-1',
      'NEW_PAID_BOOKING:guide-user',
    ]);
  });
});

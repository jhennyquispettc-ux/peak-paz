import type { Booking } from './booking.js';
import {
  bookingNotice,
  busyWindow,
  providerUserIdOf,
  RUNNING_STATUSES,
} from './booking-rules.js';
import { BookingStatus } from './bookings.enums.js';

const privateBooking = {
  id: 'booking-1',
  code: 'PP-AAAA2222',
  tourDate: '2026-12-12',
  route: { nameEs: 'Choro' },
  guideProfile: { id: 'guide-1', userId: 'guide-user' },
} as Booking;

const groupBooking = {
  id: 'booking-2',
  code: 'PP-BBBB3333',
  tourDate: null,
  route: null,
  groupDeparture: {
    departureDate: '2026-12-20',
    route: { nameEs: 'Muela' },
    agency: { userId: 'agency-user' },
  },
} as unknown as Booking;

describe('bookingNotice', () => {
  it('reads the route and date of a private booking', () => {
    expect(bookingNotice(privateBooking)).toEqual({
      bookingId: 'booking-1',
      code: 'PP-AAAA2222',
      route: 'Choro',
      date: '2026-12-12',
    });
  });

  it('falls back to the departure of a group booking and keeps extras', () => {
    expect(bookingNotice(groupBooking, { note: 'ok' })).toEqual({
      bookingId: 'booking-2',
      code: 'PP-BBBB3333',
      route: 'Muela',
      date: '2026-12-20',
      note: 'ok',
    });
  });
});

describe('providerUserIdOf', () => {
  it('returns the guide user or the agency user', () => {
    expect(providerUserIdOf(privateBooking)).toBe('guide-user');
    expect(providerUserIdOf(groupBooking)).toBe('agency-user');
    expect(providerUserIdOf({ id: 'x' } as Booking)).toBeNull();
  });
});

describe('busyWindow', () => {
  it('widens the interval by the buffer on both sides', () => {
    const window = busyWindow(
      {
        startsAt: new Date('2026-12-12T10:00:00Z'),
        endsAt: new Date('2026-12-12T14:00:00Z'),
      },
      30,
    );
    expect(window.busyFrom.toISOString()).toBe('2026-12-12T09:30:00.000Z');
    expect(window.busyUntil.toISOString()).toBe('2026-12-12T14:30:00.000Z');
  });
});

describe('RUNNING_STATUSES', () => {
  it('contains only the statuses of a tour in progress or paid', () => {
    expect([...RUNNING_STATUSES]).toEqual([
      BookingStatus.CONFIRMED,
      BookingStatus.IN_PROGRESS,
    ]);
  });
});

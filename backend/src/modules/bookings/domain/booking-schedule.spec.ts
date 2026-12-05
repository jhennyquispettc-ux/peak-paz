import type { Booking } from './booking.js';
import { bookingEndsAt, bookingStartsAt } from './booking-schedule.js';

describe('booking schedule', () => {
  const privateBooking = {
    tourDate: '2026-12-12',
    startTime: '07:00:00',
    endsAt: new Date('2026-12-13T20:00:00Z'),
  } as Booking;
  const groupBooking = {
    tourDate: null,
    startTime: null,
    endsAt: null,
    groupDeparture: { departureDate: '2026-12-20', meetingTime: '06:30:00' },
  } as Booking;

  it('starts at the La Paz time of the tour or of the departure', () => {
    expect(bookingStartsAt(privateBooking).toISOString()).toBe(
      '2026-12-12T11:00:00.000Z',
    );
    expect(bookingStartsAt(groupBooking).toISOString()).toBe(
      '2026-12-20T10:30:00.000Z',
    );
  });

  it('ends at the stored instant or at the end of the day', () => {
    expect(bookingEndsAt(privateBooking).toISOString()).toBe(
      '2026-12-13T20:00:00.000Z',
    );
    expect(bookingEndsAt(groupBooking).toISOString()).toBe(
      '2026-12-21T04:00:00.000Z',
    );
  });
});

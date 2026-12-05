import type { Booking, BusyWindow, TourInterval } from './booking.js';
import { BookingStatus } from './bookings.enums.js';

export type NoticeData = Record<string, string | number>;

export const SEAT_HOLDING_STATUSES = [
  BookingStatus.ACCEPTED,
  BookingStatus.CONFIRMED,
];

export const BLOCKING_BOOKING_STATUSES = [
  BookingStatus.ACCEPTED,
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
];

export const RUNNING_STATUSES = new Set([
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
]);

export function bookingNotice(
  booking: Booking,
  extra: NoticeData = {},
): NoticeData {
  const departure = booking.groupDeparture;
  return {
    bookingId: booking.id,
    code: booking.code,
    route: (booking.route ?? departure?.route)?.nameEs ?? '',
    date: booking.tourDate ?? departure?.departureDate ?? '',
    ...extra,
  };
}

export function providerUserIdOf(booking: Booking): string | null {
  return (
    booking.guideProfile?.userId ??
    booking.groupDeparture?.agency?.userId ??
    null
  );
}

export function busyWindow(
  interval: TourInterval,
  bufferMinutes: number,
): BusyWindow {
  return {
    busyFrom: new Date(interval.startsAt.getTime() - bufferMinutes * 60_000),
    busyUntil: new Date(interval.endsAt.getTime() + bufferMinutes * 60_000),
  };
}

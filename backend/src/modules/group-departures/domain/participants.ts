import type { Booking } from '../../bookings/domain/booking.js';
import { SEAT_HOLDING_STATUSES } from '../../bookings/domain/booking-rules.js';
import {
  BookingSource,
  BookingStatus,
} from '../../bookings/domain/bookings.enums.js';
import type { DepartureView, GroupDeparture } from './group-departure.js';

export interface Participant {
  bookingId: string;
  code: string;
  source: string;
  status: string;
  peopleCount: number;
  name: string;
  contact: string | null;
}

export type AgencyDepartureView = DepartureView & {
  participants: Participant[];
};

function contactOf(booking: Booking): string | null {
  if (booking.source === BookingSource.MANUAL) return booking.manualContact;
  if (booking.status !== BookingStatus.CONFIRMED || !booking.tourist) {
    return null;
  }
  return [booking.tourist.email, booking.tourist.phone]
    .filter(Boolean)
    .join(', ');
}

export function toAgencyDepartureView(
  departure: GroupDeparture,
  bookings: Booking[],
): AgencyDepartureView {
  const seats = bookings
    .filter((booking) => SEAT_HOLDING_STATUSES.includes(booking.status))
    .reduce((total, booking) => total + booking.peopleCount, 0);
  return {
    ...departure,
    seatsTaken: seats,
    participants: bookings.map((booking) => ({
      bookingId: booking.id,
      code: booking.code,
      source: booking.source,
      status: booking.status,
      peopleCount: booking.peopleCount,
      name: booking.tourist
        ? `${booking.tourist.firstName} ${booking.tourist.lastName}`
        : 'Reserva manual',
      contact: contactOf(booking),
    })),
  };
}

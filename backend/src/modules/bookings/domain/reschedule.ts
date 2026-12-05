import type { Booking } from './booking.js';
import { RescheduleResponse } from './bookings.enums.js';

export interface Reschedule {
  id: string;
  bookingId: string;
  booking?: Booking;
  previousDate: string;
  newDate: string;
  reason: string;
  response: RescheduleResponse;
  respondBy: Date;
  respondedAt: Date | null;
  createdAt: Date;
}

export interface NewReschedule {
  bookingId: string;
  previousDate: string;
  newDate: string;
  reason: string;
  respondBy: Date;
}

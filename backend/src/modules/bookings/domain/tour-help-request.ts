import type { Booking } from './booking.js';
import { TourHelpStatus } from './bookings.enums.js';

export interface TourHelpRequest {
  id: string;
  bookingId: string;
  booking?: Booking;
  description: string;
  status: TourHelpStatus;
  adminNote: string | null;
  attendedById: string | null;
  attendedAt: Date | null;
  createdAt: Date;
}

export interface NewTourHelpRequest {
  bookingId: string;
  description: string;
}

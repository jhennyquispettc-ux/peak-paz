import type { Booking } from '../../bookings/domain/booking.js';

export interface Review {
  id: string;
  bookingId: string;
  booking: Booking;
  rating: number;
  comment: string | null;
  hiddenAt: Date | null;
  hiddenById: string | null;
  hiddenReason: string | null;
  createdAt: Date;
}

export interface NewReview {
  bookingId: string;
  rating: number;
  comment: string | null;
}

export interface ReviewVisibility {
  hiddenAt: Date | null;
  hiddenById: string | null;
  hiddenReason: string | null;
}

export interface RatingSummary {
  average: number;
  count: number;
}

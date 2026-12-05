import { Inject, Injectable } from '@nestjs/common';
import type { Page } from '../../../common/domain/page.js';
import type { Booking } from '../domain/booking.js';
import type { BookingStatus, BookingType } from '../domain/bookings.enums.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';

export interface AdminBookingQuery {
  skip: number;
  take: number;
  status?: BookingStatus;
  type?: BookingType;
}

@Injectable()
export class AdminBookingsService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
  ) {}

  list(query: AdminBookingQuery): Promise<Page<Booking>> {
    return this.bookings.findPage({
      skip: query.skip,
      take: query.take,
      status: query.status,
      type: query.type,
    });
  }
}

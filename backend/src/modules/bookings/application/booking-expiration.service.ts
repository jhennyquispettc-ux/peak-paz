import { Inject, Injectable } from '@nestjs/common';
import {
  APP_LOGGER,
  type AppLogger,
} from '../../../common/application/ports/app-logger.port.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';

@Injectable()
export class BookingExpirationService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  async expireOverdue(now: Date): Promise<number> {
    const expired = await this.bookings.expireOverdue(now);
    if (expired > 0)
      this.logger.log(
        `${expired} bookings expired`,
        BookingExpirationService.name,
      );
    return expired;
  }
}

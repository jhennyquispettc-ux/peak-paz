import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { BookingExpirationService } from '../../application/booking-expiration.service.js';
import { ReschedulesService } from '../../application/reschedules.service.js';
import { TourChecksService } from '../../application/tour-checks.service.js';

const EVERY_MINUTE = 60_000;
const EVERY_FIVE_MINUTES = 5 * 60_000;
const TEN_MINUTES = 10 * 60_000;

function stackOf(error: unknown): string | undefined {
  return error instanceof Error ? error.stack : undefined;
}

@Injectable()
export class BookingExpirationScheduler {
  private readonly logger = new Logger(BookingExpirationScheduler.name);

  constructor(private readonly expiration: BookingExpirationService) {}

  @Interval('booking-expiration', EVERY_MINUTE)
  async run(): Promise<void> {
    try {
      await this.expiration.expireOverdue(new Date());
    } catch (error) {
      this.logger.error('Booking expiration failed', stackOf(error));
    }
  }
}

@Injectable()
export class RescheduleExpiryScheduler {
  private readonly logger = new Logger(RescheduleExpiryScheduler.name);

  constructor(private readonly reschedules: ReschedulesService) {}

  @Interval('reschedule-expiry', EVERY_FIVE_MINUTES)
  async run(): Promise<void> {
    try {
      const expired = await this.reschedules.expireDue(new Date());
      if (expired > 0) this.logger.log(`${expired} date changes expired`);
    } catch (error) {
      this.logger.error('Date change expiry failed', stackOf(error));
    }
  }
}

@Injectable()
export class ReconfirmationAlertScheduler {
  private readonly logger = new Logger(ReconfirmationAlertScheduler.name);

  constructor(private readonly checks: TourChecksService) {}

  @Interval('reconfirmation-alerts', TEN_MINUTES)
  async run(): Promise<void> {
    try {
      await this.checks.alertMissedReconfirmations(new Date());
    } catch (error) {
      this.logger.error('Reconfirmation alerts failed', stackOf(error));
    }
  }
}

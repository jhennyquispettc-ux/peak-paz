import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { BookingCompletionService } from '../../application/booking-completion.service.js';
import { DepartureLifecycleService } from '../../application/departure-lifecycle.service.js';
import { SuspendedGuideBookingsService } from '../../application/suspended-guide-bookings.service.js';

const EVERY_FIVE_MINUTES = 5 * 60_000;

function stackOf(error: unknown): string | undefined {
  return error instanceof Error ? error.stack : undefined;
}

@Injectable()
export class BookingCompletionScheduler {
  private readonly logger = new Logger(BookingCompletionScheduler.name);

  constructor(private readonly completion: BookingCompletionService) {}

  @Interval('booking-completion', EVERY_FIVE_MINUTES)
  async run(): Promise<void> {
    try {
      await this.completion.completeFinished(new Date());
    } catch (error) {
      this.logger.error('Booking completion failed', stackOf(error));
    }
  }
}

@Injectable()
export class DepartureLifecycleScheduler {
  private readonly logger = new Logger(DepartureLifecycleScheduler.name);

  constructor(private readonly lifecycle: DepartureLifecycleService) {}

  @Interval('departure-lifecycle', EVERY_FIVE_MINUTES)
  async run(): Promise<void> {
    try {
      await this.lifecycle.closeDue(new Date());
      await this.lifecycle.cancelForSuspendedAgencies(new Date());
      await this.lifecycle.completeFinishedDepartures();
    } catch (error) {
      this.logger.error('Departure lifecycle failed', stackOf(error));
    }
  }
}

@Injectable()
export class SuspendedGuideBookingsScheduler {
  private readonly logger = new Logger(SuspendedGuideBookingsScheduler.name);

  constructor(private readonly suspended: SuspendedGuideBookingsService) {}

  @Interval('suspended-guide-bookings', EVERY_FIVE_MINUTES)
  async run(): Promise<void> {
    try {
      await this.suspended.cancelOpenBookings(new Date());
    } catch (error) {
      this.logger.error(
        'Cancelling bookings of suspended guides failed',
        stackOf(error),
      );
    }
  }
}

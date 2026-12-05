import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { StrikesService } from '../../application/strikes.service.js';

const EVERY_HOUR = 60 * 60_000;

@Injectable()
export class StrikeExpiryScheduler {
  private readonly logger = new Logger(StrikeExpiryScheduler.name);

  constructor(private readonly strikes: StrikesService) {}

  @Interval('strike-expiry', EVERY_HOUR)
  async run(): Promise<void> {
    try {
      const expired = await this.strikes.expireDue();
      if (expired > 0) this.logger.log(`${expired} strikes expired`);
    } catch (error) {
      this.logger.error(
        'Strike expiry failed',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

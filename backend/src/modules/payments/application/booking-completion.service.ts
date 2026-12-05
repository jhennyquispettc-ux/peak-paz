import { Inject, Injectable } from '@nestjs/common';
import {
  APP_LOGGER,
  type AppLogger,
} from '../../../common/application/ports/app-logger.port.js';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  DISPUTE_REPOSITORY,
  type DisputeRepository,
} from '../../bookings/application/ports/dispute.repository.js';
import { RUNNING_STATUSES } from '../../bookings/domain/booking-rules.js';
import {
  BookingSource,
  BookingStatus,
  DisputeParty,
  DisputeReason,
} from '../../bookings/domain/bookings.enums.js';
import {
  CompletionOutcome,
  completionOutcome,
} from '../../bookings/domain/tour-checks.js';
import { PayoutsService } from './payouts.service.js';

const BATCH_SIZE = 100;
const MS_PER_HOUR = 60 * 60_000;

export interface CompletionSummary {
  completed: number;
  disputed: number;
}

@Injectable()
export class BookingCompletionService {
  constructor(
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(DISPUTE_REPOSITORY) private readonly disputes: DisputeRepository,
    private readonly payouts: PayoutsService,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  async completeFinished(now: Date): Promise<CompletionSummary> {
    const graceHours = await this.settings.getNumber(
      'START_CONFIRM_GRACE_HOURS',
    );
    const guideCutoff = new Date(now.getTime() - graceHours * MS_PER_HOUR);
    const ids = await this.bookings.findFinishedIds(
      now,
      guideCutoff,
      BATCH_SIZE,
    );
    const summary: CompletionSummary = { completed: 0, disputed: 0 };
    for (const id of ids) {
      await this.unitOfWork.run(async (tx) => {
        const booking = await this.bookings.lockById(id, tx);
        if (!booking || !RUNNING_STATUSES.has(booking.status)) return;
        if (await this.disputes.existsForBooking(booking.id, tx)) return;

        const outcome = booking.guideProfileId
          ? completionOutcome(booking.guideStartedAt, booking.touristStartedAt)
          : CompletionOutcome.COMPLETE;
        if (outcome === CompletionOutcome.DISPUTE) {
          await this.disputes.insert(
            {
              bookingId: booking.id,
              reason: DisputeReason.START_MISMATCH,
              openedBy: DisputeParty.SYSTEM,
              description: null,
            },
            tx,
          );
          await this.notices.notifyAdmins(tx, 'CASE_OPENED', {
            kind: 'START_MISMATCH_CASE',
            code: booking.code,
            section: 'disputas',
          });
          summary.disputed++;
          return;
        }

        booking.status = BookingStatus.COMPLETED;
        await this.bookings.save(booking, tx);
        if (booking.source === BookingSource.WEB) {
          await this.payouts.createForBooking(booking, tx);
        }
        summary.completed++;
      });
    }
    if (summary.completed > 0 || summary.disputed > 0) {
      this.logger.log(
        `${summary.completed} bookings completed, ${summary.disputed} sent to dispute`,
        BookingCompletionService.name,
      );
    }
    return summary;
  }
}

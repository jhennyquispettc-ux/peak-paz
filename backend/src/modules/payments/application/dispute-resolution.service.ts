import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  DISPUTE_REPOSITORY,
  type DisputeRepository,
} from '../../bookings/application/ports/dispute.repository.js';
import {
  bookingNotice,
  providerUserIdOf,
  RUNNING_STATUSES,
} from '../../bookings/domain/booking-rules.js';
import {
  BookingSource,
  BookingStatus,
  DisputeDecision,
  DisputeStatus,
} from '../../bookings/domain/bookings.enums.js';
import {
  DisputeNotFoundError,
  DisputeResolvedError,
  InvalidBookingStatusError,
} from '../../bookings/domain/bookings.errors.js';
import type { Dispute } from '../../bookings/domain/dispute.js';
import type { RefundOutcome } from '../domain/payment.js';
import { RefundReason } from '../domain/payments.enums.js';
import { BookingCancellationService } from './booking-cancellation.service.js';
import {
  COMPLAINT_REPOSITORY,
  type ComplaintRepository,
} from './ports/complaint.repository.js';
import {
  STRIKE_ISSUER,
  type SanctionLevelName,
  type StrikeIssuer,
  type StrikeView,
} from './ports/sanctions.port.js';
import { PayoutsService } from './payouts.service.js';

const NO_SHOW_STRIKE_WEIGHT = 2;
const NO_SHOW_REASON = 'El guía no se presentó al tour';

export interface DisputeQuery {
  skip: number;
  take: number;
  status?: DisputeStatus;
}

export interface ResolveDisputeInput {
  decision: DisputeDecision;
  resolution: string;
}

export interface DisputeResolution {
  dispute: Dispute;
  refund: RefundOutcome | null;
  strike: StrikeView | null;
  activeStrikes: number | null;
  sanction: SanctionLevelName | null;
}

@Injectable()
export class DisputeResolutionService {
  constructor(
    @Inject(DISPUTE_REPOSITORY) private readonly disputes: DisputeRepository,
    @Inject(COMPLAINT_REPOSITORY)
    private readonly complaints: ComplaintRepository,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    private readonly cancellations: BookingCancellationService,
    private readonly payouts: PayoutsService,
    @Inject(STRIKE_ISSUER) private readonly issuer: StrikeIssuer,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(query: DisputeQuery): Promise<Page<Dispute>> {
    return this.disputes.findPage({
      skip: query.skip,
      take: query.take,
      status: query.status,
    });
  }

  async get(id: string): Promise<Dispute> {
    const dispute = await this.disputes.findById(id);
    if (!dispute) throw new DisputeNotFoundError();
    return dispute;
  }

  async resolve(
    adminId: string,
    id: string,
    input: ResolveDisputeInput,
  ): Promise<DisputeResolution> {
    const outcome = await this.unitOfWork.run(async (tx) => {
      await this.disputes.lockById(id, tx);
      const dispute = await this.disputes.findById(id, tx);
      if (!dispute) throw new DisputeNotFoundError();
      if (dispute.status !== DisputeStatus.OPEN) {
        throw new DisputeResolvedError();
      }
      const booking = await this.bookings.lockById(dispute.bookingId, tx);
      const detail = await this.bookings.findDetailById(dispute.bookingId, tx);
      if (!booking || !detail || !RUNNING_STATUSES.has(booking.status)) {
        throw new InvalidBookingStatusError(booking?.status ?? 'missing');
      }
      const now = this.clock.now();

      let refund: RefundOutcome | null = null;
      let strikeId: string | null = null;
      let activeStrikes: number | null = null;
      let sanction: SanctionLevelName | null = null;

      if (input.decision === DisputeDecision.TOUR_HAPPENED) {
        detail.status = BookingStatus.COMPLETED;
        await this.bookings.save(detail, tx);
        if (detail.source === BookingSource.WEB) {
          await this.payouts.createForBooking(detail, tx);
        }
      } else {
        refund = await this.cancellations.cancelByProviderWithRefund(
          detail,
          RefundReason.PROVIDER_CANCELLATION,
          NO_SHOW_REASON,
          now,
          tx,
        );
        const issued = await this.issuer.issue(
          {
            provider: { kind: 'GUIDE', id: detail.guideProfileId! },
            subjectId: detail.id,
            reason: 'NO_SHOW',
            weight: NO_SHOW_STRIKE_WEIGHT,
            adminId,
          },
          now,
          tx,
        );
        await this.complaints.closeAsRefunded(
          detail.id,
          adminId,
          input.resolution,
          now,
          tx,
        );
        strikeId = issued.strikeId;
        activeStrikes = issued.activeStrikes;
        sanction = issued.sanction;
      }

      dispute.status = DisputeStatus.RESOLVED;
      dispute.decision = input.decision;
      dispute.resolution = input.resolution;
      dispute.resolvedById = adminId;
      dispute.resolvedAt = now;
      await this.disputes.save(dispute, tx);
      const notice = bookingNotice(detail, {
        decision: input.decision,
        resolution: input.resolution,
      });
      for (const userId of [detail.touristId, providerUserIdOf(detail)]) {
        await this.notices.notify(tx, userId, 'DISPUTE_RESOLVED', notice);
      }
      return { refund, strikeId, activeStrikes, sanction };
    });

    return {
      dispute: await this.get(id),
      refund: outcome.refund,
      strike: outcome.strikeId
        ? await this.issuer.findStrike(outcome.strikeId)
        : null,
      activeStrikes: outcome.activeStrikes,
      sanction: outcome.sanction,
    };
  }
}

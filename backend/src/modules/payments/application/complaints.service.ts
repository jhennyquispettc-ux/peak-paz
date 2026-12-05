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
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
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
  bookingNotice,
  providerUserIdOf,
  RUNNING_STATUSES,
} from '../../bookings/domain/booking-rules.js';
import {
  bookingEndsAt,
  bookingStartsAt,
} from '../../bookings/domain/booking-schedule.js';
import { BookingStatus } from '../../bookings/domain/bookings.enums.js';
import {
  BookingNotFoundError,
  InvalidBookingStatusError,
  NoShowReportTooEarlyError,
} from '../../bookings/domain/bookings.errors.js';
import { canComplain, deductionFor } from '../domain/complaint-rules.js';
import {
  ComplaintReason,
  ComplaintStatus,
  type Complaint,
} from '../domain/complaint.js';
import { round2 } from '../domain/money.js';
import type { RefundOutcome } from '../domain/payment.js';
import { RefundReason } from '../domain/payments.enums.js';
import {
  ComplaintAlreadyExistsError,
  ComplaintNotFoundError,
  ComplaintNotResolvableError,
  ComplaintOptionsNotAllowedError,
  ComplaintResolvedError,
  ComplaintWindowClosedError,
  RefundPercentRequiredError,
} from '../domain/payments.errors.js';
import { providerOf } from '../domain/provider.js';
import { BookingCancellationService } from './booking-cancellation.service.js';
import { PayoutsService } from './payouts.service.js';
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

const COMPLAINABLE = new Set([
  BookingStatus.CONFIRMED,
  BookingStatus.IN_PROGRESS,
  BookingStatus.COMPLETED,
]);
const NO_SHOW_STRIKE_WEIGHT = 2;
const MS_PER_MINUTE = 60_000;

export interface ComplaintQuery {
  skip: number;
  take: number;
  status?: ComplaintStatus;
}

export interface ResolveComplaintInput {
  decision: 'ACCEPTED' | 'REJECTED';
  refundPercent?: number;
  strike?: boolean;
  resolution: string;
}

export interface ComplaintResolution {
  complaint: Complaint;
  refund: RefundOutcome | null;
  strike: StrikeView | null;
  activeStrikes: number | null;
  sanction: SanctionLevelName | null;
}

@Injectable()
export class ComplaintsService {
  constructor(
    @Inject(COMPLAINT_REPOSITORY)
    private readonly complaints: ComplaintRepository,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    private readonly cancellations: BookingCancellationService,
    private readonly payouts: PayoutsService,
    @Inject(STRIKE_ISSUER) private readonly issuer: StrikeIssuer,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async open(
    touristId: string,
    bookingId: string,
    description: string,
    reason: ComplaintReason = ComplaintReason.GENERAL,
  ): Promise<Complaint> {
    const [windowHours, toleranceMinutes] = await Promise.all([
      this.settings.getNumber('COMPLAINT_WINDOW_HOURS'),
      this.settings.getNumber('NO_SHOW_TOLERANCE_MIN'),
    ]);
    await this.unitOfWork.run(async (tx) => {
      await this.bookings.lockById(bookingId, tx);
      const booking = await this.bookings.findDetailById(bookingId, tx);
      if (!booking || booking.touristId !== touristId) {
        throw new BookingNotFoundError();
      }
      if (!COMPLAINABLE.has(booking.status)) {
        throw new InvalidBookingStatusError(booking.status);
      }
      const now = this.clock.now();
      const startsAt = bookingStartsAt(booking);
      if (!canComplain(now, startsAt, bookingEndsAt(booking), windowHours)) {
        throw new ComplaintWindowClosedError(windowHours);
      }
      if (
        reason === ComplaintReason.NO_SHOW &&
        now.getTime() < startsAt.getTime() + toleranceMinutes * MS_PER_MINUTE
      ) {
        throw new NoShowReportTooEarlyError();
      }
      if (await this.complaints.existsForBooking(booking.id, tx)) {
        throw new ComplaintAlreadyExistsError();
      }
      await this.complaints.insert(
        { bookingId: booking.id, description, reason },
        tx,
      );
      await this.notices.notifyAdmins(tx, 'CASE_OPENED', {
        kind: 'COMPLAINT_CASE',
        code: booking.code,
        section: 'reclamos',
      });
      await this.notices.notify(
        tx,
        providerUserIdOf(booking),
        'COMPLAINT_RECEIVED',
        bookingNotice(booking),
      );
    });
    return this.getForTourist(touristId, bookingId);
  }

  async getForTourist(
    touristId: string,
    bookingId: string,
  ): Promise<Complaint> {
    const complaint = await this.complaints.findByBooking(bookingId);
    if (!complaint || complaint.booking.touristId !== touristId) {
      throw new ComplaintNotFoundError();
    }
    return complaint;
  }

  list(query: ComplaintQuery): Promise<Page<Complaint>> {
    return this.complaints.findPage({
      skip: query.skip,
      take: query.take,
      status: query.status,
    });
  }

  async get(id: string): Promise<Complaint> {
    const complaint = await this.complaints.findById(id);
    if (!complaint) throw new ComplaintNotFoundError();
    return complaint;
  }

  async resolve(
    adminId: string,
    id: string,
    input: ResolveComplaintInput,
  ): Promise<ComplaintResolution> {
    const accepted = input.decision === ComplaintStatus.ACCEPTED;
    if (!accepted && (input.refundPercent !== undefined || input.strike)) {
      throw new ComplaintOptionsNotAllowedError();
    }

    const outcome = await this.unitOfWork.run(async (tx) => {
      await this.complaints.lockById(id, tx);
      const complaint = await this.complaints.findById(id, tx);
      if (!complaint) throw new ComplaintNotFoundError();
      if (complaint.status !== ComplaintStatus.OPEN) {
        throw new ComplaintResolvedError();
      }
      await this.bookings.lockById(complaint.bookingId, tx);
      const booking = complaint.booking;
      if (
        RUNNING_STATUSES.has(booking.status) ||
        (accepted && booking.status !== BookingStatus.COMPLETED)
      ) {
        throw new ComplaintNotResolvableError();
      }
      const isNoShow = complaint.reason === ComplaintReason.NO_SHOW;
      if (accepted && !isNoShow && input.refundPercent === undefined) {
        throw new RefundPercentRequiredError();
      }
      const now = this.clock.now();

      let refund: RefundOutcome | null = null;
      let strikeId: string | null = null;
      let activeStrikes: number | null = null;
      let sanction: SanctionLevelName | null = null;

      if (accepted) {
        const percent = isNoShow ? 100 : input.refundPercent!;
        refund = await this.cancellations.refundShare(
          booking,
          percent,
          RefundReason.COMPLAINT,
          tx,
        );
        const deduction = refund
          ? deductionFor(booking.totalAmount, percent)
          : 0;
        complaint.refundPercent = percent;
        complaint.deductionAmount = deduction;
        complaint.deductionSettled = await this.payouts.deductFromPending(
          booking.id,
          deduction,
          tx,
        );
        if (isNoShow || input.strike) {
          const provider = providerOf(booking);
          const issued = await this.issuer.issue(
            {
              provider,
              subjectId:
                provider.kind === 'GUIDE'
                  ? booking.id
                  : booking.groupDepartureId!,
              reason: isNoShow ? 'NO_SHOW' : 'COMPLAINT',
              weight: isNoShow ? NO_SHOW_STRIKE_WEIGHT : 1,
              adminId,
            },
            now,
            tx,
          );
          strikeId = issued.strikeId;
          activeStrikes = issued.activeStrikes;
          sanction = issued.sanction;
        }
      }

      complaint.status = input.decision;
      complaint.resolution = input.resolution;
      complaint.resolvedById = adminId;
      complaint.resolvedAt = now;
      complaint.deductionSettled = round2(complaint.deductionSettled);
      await this.complaints.save(complaint, tx);
      const notice = bookingNotice(booking, {
        decision: input.decision,
        refundPercent: complaint.refundPercent ?? 0,
        resolution: input.resolution,
      });
      for (const userId of [booking.touristId, providerUserIdOf(booking)]) {
        await this.notices.notify(tx, userId, 'COMPLAINT_RESOLVED', notice);
      }
      return { refund, strikeId, activeStrikes, sanction };
    });

    return {
      complaint: await this.get(id),
      refund: outcome.refund,
      strike: outcome.strikeId
        ? await this.issuer.findStrike(outcome.strikeId)
        : null,
      activeStrikes: outcome.activeStrikes,
      sanction: outcome.sanction,
    };
  }
}

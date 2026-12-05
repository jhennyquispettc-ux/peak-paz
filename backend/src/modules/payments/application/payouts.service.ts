import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import { AgencyNotFoundError } from '../../agencies/domain/agencies.errors.js';
import { GuideNotFoundError } from '../../guides/domain/guides.errors.js';
import { bookingEndsAt } from '../../bookings/domain/booking-schedule.js';
import type { Booking } from '../../bookings/domain/booking.js';
import {
  GROUP_DEPARTURE_REPOSITORY,
  type GroupDepartureRepository,
} from '../../group-departures/application/ports/group-departure.repository.js';
import { round2, splitPayout } from '../domain/money.js';
import type { Payout } from '../domain/payment.js';
import { PayoutStatus } from '../domain/payments.enums.js';
import {
  PayoutAlreadyPaidError,
  PayoutNotFoundError,
  PayoutNotReadyError,
  PayoutOnHoldError,
} from '../domain/payments.errors.js';
import {
  payableFrom,
  PayoutStage,
  payoutStage,
} from '../domain/payout-rules.js';
import type { ProviderRef } from '../domain/provider.js';
import {
  COMPLAINT_REPOSITORY,
  type ComplaintRepository,
} from './ports/complaint.repository.js';
import {
  PAYOUT_REPOSITORY,
  type PayoutRepository,
} from './ports/payout.repository.js';
import {
  PROVIDER_DIRECTORY,
  type ProviderDirectory,
} from './ports/provider-directory.port.js';
import {
  PENALTY_SETTLEMENT,
  type PenaltySettlement,
} from './ports/sanctions.port.js';

export interface PayoutQuery {
  skip: number;
  take: number;
  status?: PayoutStatus;
}

export interface PayoutRow {
  payout: Payout;
  stage: PayoutStage;
  payableAt: Date;
}

@Injectable()
export class PayoutsService {
  constructor(
    @Inject(PAYOUT_REPOSITORY) private readonly payouts: PayoutRepository,
    @Inject(PROVIDER_DIRECTORY) private readonly providers: ProviderDirectory,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(PENALTY_SETTLEMENT) private readonly penalties: PenaltySettlement,
    @Inject(GROUP_DEPARTURE_REPOSITORY)
    private readonly departures: GroupDepartureRepository,
    @Inject(COMPLAINT_REPOSITORY)
    private readonly complaints: ComplaintRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async createForBooking(
    booking: Booking,
    tx: TransactionContext,
    grossAmount = booking.totalAmount,
  ): Promise<void> {
    if (await this.payouts.existsForBooking(booking.id, tx)) return;
    const commissionRate = await this.settings.getNumber('COMMISSION_RATE');
    const beforeFines = splitPayout(grossAmount, commissionRate);
    const provider = await this.providerOf(booking, tx);
    const penaltyDeduction = provider
      ? await this.penalties.settle(provider, beforeFines.netAmount, tx)
      : 0;
    const { commissionAmount, netAmount } = splitPayout(
      grossAmount,
      commissionRate,
      penaltyDeduction,
    );
    await this.payouts.insertIfMissing(
      {
        bookingId: booking.id,
        grossAmount,
        commissionRate,
        commissionAmount,
        penaltyDeduction,
        netAmount,
        status: PayoutStatus.PENDING,
      },
      tx,
    );
  }

  private async providerOf(
    booking: Booking,
    tx: TransactionContext,
  ): Promise<ProviderRef | null> {
    if (booking.guideProfileId) {
      return { kind: 'GUIDE', id: booking.guideProfileId };
    }
    if (!booking.groupDepartureId) return null;
    const departure = await this.departures.findById(
      booking.groupDepartureId,
      tx,
    );
    return departure ? { kind: 'AGENCY', id: departure.agencyId } : null;
  }

  listAll(query: PayoutQuery): Promise<Page<PayoutRow>> {
    return this.page(query);
  }

  async listForGuide(
    userId: string,
    query: PayoutQuery,
  ): Promise<Page<PayoutRow>> {
    const profileId = await this.providers.findGuideProfileIdByUserId(userId);
    if (!profileId) throw new GuideNotFoundError();
    return this.page(query, profileId);
  }

  async listForAgency(
    userId: string,
    query: PayoutQuery,
  ): Promise<Page<PayoutRow>> {
    const agencyId = await this.providers.findAgencyIdByUserId(userId);
    if (!agencyId) throw new AgencyNotFoundError();
    return this.page(query, undefined, agencyId);
  }

  async deductFromPending(
    bookingId: string,
    amount: number,
    tx: TransactionContext,
  ): Promise<number> {
    const payout = await this.payouts.findPendingForBookingForUpdate(
      bookingId,
      tx,
    );
    if (!payout || amount <= 0) return 0;
    const applied = round2(Math.min(amount, payout.netAmount));
    payout.penaltyDeduction = round2(payout.penaltyDeduction + applied);
    payout.netAmount = round2(payout.netAmount - applied);
    await this.payouts.save(payout, tx);
    return applied;
  }

  async markPaid(id: string): Promise<PayoutRow> {
    const payout = await this.payouts.findById(id);
    if (!payout) throw new PayoutNotFoundError();
    if (await this.complaints.hasOpenForBooking(payout.bookingId)) {
      throw new PayoutOnHoldError();
    }
    if (payout.status === PayoutStatus.PAID) {
      throw new PayoutAlreadyPaidError();
    }
    const windowHours = await this.settings.getNumber('COMPLAINT_WINDOW_HOURS');
    const payableAt = payableFrom(bookingEndsAt(payout.booking!), windowHours);
    const now = this.clock.now();
    if (now < payableAt) throw new PayoutNotReadyError(payableAt);
    payout.status = PayoutStatus.PAID;
    payout.paidAt = now;
    await this.payouts.save(payout);
    return { payout, stage: PayoutStage.PAID, payableAt };
  }

  private async page(
    query: PayoutQuery,
    guideProfileId?: string,
    agencyId?: string,
  ): Promise<Page<PayoutRow>> {
    const { items, total } = await this.payouts.findPage({
      skip: query.skip,
      take: query.take,
      status: query.status,
      guideProfileId,
      agencyId,
    });
    const windowHours = await this.settings.getNumber('COMPLAINT_WINDOW_HOURS');
    const open = await this.complaints.openBookingIds(
      items.map((payout) => payout.bookingId),
    );
    const now = this.clock.now();
    return {
      items: items.map((payout) => {
        const payableAt = payableFrom(
          bookingEndsAt(payout.booking!),
          windowHours,
        );
        return {
          payout,
          payableAt,
          stage: payoutStage({
            paid: payout.status === PayoutStatus.PAID,
            hasOpenComplaint: open.has(payout.bookingId),
            payableAt,
            now,
          }),
        };
      }),
      total,
    };
  }
}

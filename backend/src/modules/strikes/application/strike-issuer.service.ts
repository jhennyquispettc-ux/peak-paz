import { Inject, Injectable } from '@nestjs/common';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../common/domain/provider.js';
import { addMonths } from '../domain/sanctions.js';
import type { SanctionOutcome, Strike } from '../domain/strike.js';
import type { StrikeReason } from '../domain/strikes.enums.js';
import {
  STRIKE_REPOSITORY,
  type StrikeRepository,
} from './ports/strike.repository.js';
import { StrikePenaltiesService } from './strike-penalties.service.js';

export interface StrikeToIssue {
  provider: SanctionedProvider;
  subjectId: string;
  reason: StrikeReason;
  weight: number;
  adminId: string;
}

export interface IssuedStrike {
  strikeId: string;
  sanction: SanctionOutcome;
}

@Injectable()
export class StrikeIssuerService {
  constructor(
    @Inject(STRIKE_REPOSITORY) private readonly strikes: StrikeRepository,
    private readonly penalties: StrikePenaltiesService,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
  ) {}

  async issue(
    strike: StrikeToIssue,
    now: Date,
    tx: TransactionContext,
  ): Promise<IssuedStrike> {
    const validityMonths = await this.settings.getNumber(
      'STRIKE_VALIDITY_MONTHS',
    );
    const byGuide = strike.provider.kind === ProviderKind.GUIDE;
    const created = await this.strikes.insert(
      {
        bookingId: byGuide ? strike.subjectId : null,
        groupDepartureId: byGuide ? null : strike.subjectId,
        reason: strike.reason,
        weight: strike.weight,
        expiresAt: addMonths(now, validityMonths),
        assignedById: strike.adminId,
      },
      tx,
    );
    const sanction = await this.penalties.apply(strike.provider, now, tx);
    await this.notices.notify(tx, sanction.userId, 'SANCTION_APPLIED', {
      reason: strike.reason,
      activeStrikes: sanction.activeStrikes,
      consequence: sanction.level,
    });
    return { strikeId: created.id, sanction };
  }

  countActive(
    provider: SanctionedProvider,
    now: Date,
    tx?: TransactionContext,
  ): Promise<number> {
    return this.strikes.countActive(provider, now, tx);
  }

  findStrike(strikeId: string): Promise<Strike | null> {
    return this.strikes.findById(strikeId);
  }
}

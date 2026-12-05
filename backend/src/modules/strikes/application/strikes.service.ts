import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import type { Page } from '../../../common/domain/page.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../common/domain/provider.js';
import { AgencyNotFoundError } from '../../agencies/domain/agencies.errors.js';
import { GuideNotFoundError } from '../../guides/domain/guides.errors.js';
import type { SanctionsSummary, Strike } from '../domain/strike.js';
import { StrikeStatus } from '../domain/strikes.enums.js';
import {
  StrikeNotActiveError,
  StrikeNotFoundError,
} from '../domain/strikes.errors.js';
import { FinesService } from './fines.service.js';
import {
  SANCTIONED_PROVIDERS,
  type SanctionedProviders,
} from './ports/sanctioned-providers.port.js';
import {
  STRIKE_REPOSITORY,
  type StrikeRepository,
} from './ports/strike.repository.js';

export interface StrikeListing {
  skip: number;
  take: number;
  status?: StrikeStatus;
  guideProfileId?: string;
  agencyId?: string;
}

@Injectable()
export class StrikesService {
  constructor(
    @Inject(STRIKE_REPOSITORY) private readonly strikes: StrikeRepository,
    @Inject(SANCTIONED_PROVIDERS)
    private readonly providers: SanctionedProviders,
    private readonly fines: FinesService,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(listing: StrikeListing): Promise<Page<Strike>> {
    const provider: SanctionedProvider | undefined = listing.guideProfileId
      ? { kind: ProviderKind.GUIDE, id: listing.guideProfileId }
      : listing.agencyId
        ? { kind: ProviderKind.AGENCY, id: listing.agencyId }
        : undefined;
    return this.strikes.findPage({
      skip: listing.skip,
      take: listing.take,
      status: listing.status,
      provider,
    });
  }

  async revert(id: string): Promise<Strike> {
    const strike = await this.strikes.findById(id);
    if (!strike) throw new StrikeNotFoundError();
    if (strike.status !== StrikeStatus.ACTIVE) {
      throw new StrikeNotActiveError();
    }
    await this.strikes.updateStatus(id, StrikeStatus.REVERTED);
    return { ...strike, status: StrikeStatus.REVERTED };
  }

  async summaryForGuide(userId: string): Promise<SanctionsSummary> {
    const profile = await this.providers.findByUserId(
      ProviderKind.GUIDE,
      userId,
    );
    if (!profile) throw new GuideNotFoundError();
    return this.summary(
      { kind: ProviderKind.GUIDE, id: profile.id },
      profile.hiddenUntil,
    );
  }

  async summaryForAgency(userId: string): Promise<SanctionsSummary> {
    const agency = await this.providers.findByUserId(
      ProviderKind.AGENCY,
      userId,
    );
    if (!agency) throw new AgencyNotFoundError();
    return this.summary(
      { kind: ProviderKind.AGENCY, id: agency.id },
      agency.hiddenUntil,
    );
  }

  async expireDue(): Promise<number> {
    return this.strikes.expireDue(this.clock.now());
  }

  private async summary(
    provider: SanctionedProvider,
    hiddenUntil: Date | null,
  ): Promise<SanctionsSummary> {
    const now = this.clock.now();
    const [activeStrikes, strikes, pendingFines, toHide, toSuspend] =
      await Promise.all([
        this.strikes.countActive(provider, now),
        this.strikes.findForProvider(provider),
        this.fines.pendingFor(provider),
        this.settings.getNumber('STRIKES_TO_HIDE'),
        this.settings.getNumber('STRIKES_TO_SUSPEND'),
      ]);
    return {
      activeStrikes,
      strikesToHide: toHide,
      strikesToSuspend: toSuspend,
      hiddenUntil: hiddenUntil && hiddenUntil > now ? hiddenUntil : null,
      pendingFines,
      strikes,
    };
  }
}

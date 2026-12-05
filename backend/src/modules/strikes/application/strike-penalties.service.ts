import { Inject, Injectable } from '@nestjs/common';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../common/domain/provider.js';
import { AgencyNotFoundError } from '../../agencies/domain/agencies.errors.js';
import { GuideNotFoundError } from '../../guides/domain/guides.errors.js';
import {
  hiddenUntil,
  SanctionLevel,
  sanctionLevel,
} from '../domain/sanctions.js';
import type { SanctionedAccount, SanctionOutcome } from '../domain/strike.js';
import {
  ACCOUNT_SUSPENSION,
  type AccountSuspension,
} from './ports/account-suspension.port.js';
import {
  SANCTIONED_PROVIDERS,
  type SanctionedProviders,
} from './ports/sanctioned-providers.port.js';
import {
  STRIKE_REPOSITORY,
  type StrikeRepository,
} from './ports/strike.repository.js';

@Injectable()
export class StrikePenaltiesService {
  constructor(
    @Inject(STRIKE_REPOSITORY) private readonly strikes: StrikeRepository,
    @Inject(SANCTIONED_PROVIDERS)
    private readonly providers: SanctionedProviders,
    @Inject(ACCOUNT_SUSPENSION) private readonly accounts: AccountSuspension,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
  ) {}

  async apply(
    provider: SanctionedProvider,
    now: Date,
    tx: TransactionContext,
  ): Promise<SanctionOutcome> {
    const account = await this.accountOf(provider, tx);
    const [toHide, toSuspend, hiddenDays, activeStrikes] = await Promise.all([
      this.settings.getNumber('STRIKES_TO_HIDE'),
      this.settings.getNumber('STRIKES_TO_SUSPEND'),
      this.settings.getNumber('STRIKE_HIDDEN_DAYS'),
      this.strikes.countActive(provider, now, tx),
    ]);
    const level = sanctionLevel(activeStrikes, toHide, toSuspend);

    if (level === SanctionLevel.SUSPENDED) {
      await this.accounts.suspend(account.userId, tx);
    }

    let hidden = account.hiddenUntil;
    if (level === SanctionLevel.HIDDEN) {
      hidden = hiddenUntil(account.hiddenUntil, now, hiddenDays);
      await this.providers.hideUntil(provider, hidden, tx);
    }

    return {
      userId: account.userId,
      activeStrikes,
      level,
      hiddenUntil: hidden && hidden > now ? hidden : null,
    };
  }

  private async accountOf(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<SanctionedAccount> {
    const account = await this.providers.findById(provider, tx);
    if (account) return account;
    throw provider.kind === ProviderKind.GUIDE
      ? new GuideNotFoundError()
      : new AgencyNotFoundError();
  }
}

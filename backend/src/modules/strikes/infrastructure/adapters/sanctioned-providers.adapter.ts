import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import {
  ProviderKind,
  type SanctionedProvider,
} from '../../../../common/domain/provider.js';
import { AgencyDirectoryService } from '../../../agencies/application/agency-directory.service.js';
import { GuideDirectoryService } from '../../../guides/application/guide-directory.service.js';
import type { SanctionedProviders } from '../../application/ports/sanctioned-providers.port.js';
import type { SanctionedAccount } from '../../domain/strike.js';

@Injectable()
export class SanctionedProvidersAdapter implements SanctionedProviders {
  constructor(
    private readonly guides: GuideDirectoryService,
    private readonly agencies: AgencyDirectoryService,
  ) {}

  findById(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<SanctionedAccount | null> {
    return provider.kind === ProviderKind.GUIDE
      ? this.guides.findAccount(provider.id, tx)
      : this.agencies.findAccount(provider.id, tx);
  }

  findByUserId(
    kind: ProviderKind,
    userId: string,
  ): Promise<SanctionedAccount | null> {
    return kind === ProviderKind.GUIDE
      ? this.guides.findAccountByUserId(userId)
      : this.agencies.findAccountByUserId(userId);
  }

  hideUntil(
    provider: SanctionedProvider,
    until: Date,
    tx: TransactionContext,
  ): Promise<void> {
    return provider.kind === ProviderKind.GUIDE
      ? this.guides.hideUntil(provider.id, until, tx)
      : this.agencies.hideUntil(provider.id, until, tx);
  }
}

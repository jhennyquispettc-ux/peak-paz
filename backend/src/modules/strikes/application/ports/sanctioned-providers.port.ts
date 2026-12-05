import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type {
  ProviderKind,
  SanctionedProvider,
} from '../../../../common/domain/provider.js';
import type { SanctionedAccount } from '../../domain/strike.js';

export interface SanctionedProviders {
  findById(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<SanctionedAccount | null>;
  findByUserId(
    kind: ProviderKind,
    userId: string,
  ): Promise<SanctionedAccount | null>;
  hideUntil(
    provider: SanctionedProvider,
    until: Date,
    tx: TransactionContext,
  ): Promise<void>;
}

export const SANCTIONED_PROVIDERS = Symbol('SANCTIONED_PROVIDERS');

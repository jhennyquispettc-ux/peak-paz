import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';

export interface ProviderRatings {
  update(
    provider: SanctionedProvider,
    ratingAverage: number,
    reviewsCount: number,
    tx: TransactionContext,
  ): Promise<void>;
}

export const PROVIDER_RATINGS = Symbol('PROVIDER_RATINGS');

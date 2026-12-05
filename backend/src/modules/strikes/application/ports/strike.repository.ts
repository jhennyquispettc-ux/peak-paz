import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import type { NewStrike, Strike } from '../../domain/strike.js';
import type { StrikeStatus } from '../../domain/strikes.enums.js';

export interface StrikePageFilters {
  skip: number;
  take: number;
  status?: StrikeStatus;
  provider?: SanctionedProvider;
}

export interface StrikeRepository {
  insert(data: NewStrike, tx: TransactionContext): Promise<Strike>;
  findById(id: string): Promise<Strike | null>;
  updateStatus(id: string, status: StrikeStatus): Promise<void>;
  countActive(
    provider: SanctionedProvider,
    now: Date,
    tx?: TransactionContext,
  ): Promise<number>;
  findForProvider(provider: SanctionedProvider): Promise<Strike[]>;
  findPage(filters: StrikePageFilters): Promise<Page<Strike>>;
  expireDue(now: Date): Promise<number>;
}

export const STRIKE_REPOSITORY = Symbol('STRIKE_REPOSITORY');

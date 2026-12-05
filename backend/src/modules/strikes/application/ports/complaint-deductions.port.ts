import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { SanctionedProvider } from '../../../../common/domain/provider.js';
import type { ComplaintDeduction } from '../../domain/strike.js';

export interface ComplaintDeductions {
  findUnsettledForUpdate(
    provider: SanctionedProvider,
    tx: TransactionContext,
  ): Promise<ComplaintDeduction[]>;
  recordSettlement(
    id: string,
    deductionSettled: number,
    tx: TransactionContext,
  ): Promise<void>;
  sumPending(provider: SanctionedProvider): Promise<number>;
}

export const COMPLAINT_DEDUCTIONS = Symbol('COMPLAINT_DEDUCTIONS');

import type { TransactionContext } from '../../../../common/application/unit-of-work.js';

export interface AccountSuspension {
  suspend(userId: string, tx: TransactionContext): Promise<void>;
}

export const ACCOUNT_SUSPENSION = Symbol('ACCOUNT_SUSPENSION');

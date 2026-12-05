import type { TransactionContext } from '../../../../common/application/unit-of-work.js';

export interface GuideIdentity {
  lockAndCheckApproved(
    userId: string,
    tx: TransactionContext,
  ): Promise<boolean>;
}

export const GUIDE_IDENTITY = Symbol('GUIDE_IDENTITY');

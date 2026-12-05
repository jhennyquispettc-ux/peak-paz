import type { TransactionContext } from '../../../../common/application/unit-of-work.js';

export interface AccountUser {
  id: string;
  email: string;
  role: string;
  firstName: string;
  language: string;
  emailVerifiedAt: Date | null;
}

export interface UserAccounts {
  findById(userId: string): Promise<AccountUser | null>;
  markEmailVerified(
    userId: string,
    email: string,
    at: Date,
    tx: TransactionContext,
  ): Promise<boolean>;
}

export const USER_ACCOUNTS = Symbol('USER_ACCOUNTS');

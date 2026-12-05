import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { UserAccountsService } from '../../../users/application/user-accounts.service.js';
import type {
  AccountUser,
  UserAccounts,
} from '../../application/ports/user-accounts.port.js';

@Injectable()
export class UserAccountsAdapter implements UserAccounts {
  constructor(private readonly users: UserAccountsService) {}

  async findById(userId: string): Promise<AccountUser | null> {
    const user = await this.users.findById(userId);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      language: user.language,
      emailVerifiedAt: user.emailVerifiedAt,
    };
  }

  markEmailVerified(
    userId: string,
    email: string,
    at: Date,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.users.markEmailVerified(userId, email, at, tx);
  }
}

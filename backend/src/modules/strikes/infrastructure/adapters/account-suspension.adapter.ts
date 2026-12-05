import { Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { UserAccountsService } from '../../../users/application/user-accounts.service.js';
import type { AccountSuspension } from '../../application/ports/account-suspension.port.js';

@Injectable()
export class AccountSuspensionAdapter implements AccountSuspension {
  constructor(private readonly users: UserAccountsService) {}

  suspend(userId: string, tx: TransactionContext): Promise<void> {
    return this.users.suspend(userId, tx);
  }
}

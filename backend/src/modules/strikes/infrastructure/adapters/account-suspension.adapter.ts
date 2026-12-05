import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { UsersRepository } from '../../../users/repositories/users.repository.js';
import { UserStatus } from '../../../users/users.enums.js';
import type { AccountSuspension } from '../../application/ports/account-suspension.port.js';

@Injectable()
export class AccountSuspensionAdapter implements AccountSuspension {
  constructor(private readonly users: UsersRepository) {}

  suspend(userId: string, tx: TransactionContext): Promise<void> {
    return this.users.updateStatus(
      userId,
      UserStatus.SUSPENDED,
      tx as EntityManager,
    );
  }
}

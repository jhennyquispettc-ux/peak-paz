import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import { User } from '../../../users/entities/user.entity.js';
import type {
  AccountUser,
  UserAccounts,
} from '../../application/ports/user-accounts.port.js';

@Injectable()
export class UserAccountsAdapter implements UserAccounts {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async findById(userId: string): Promise<AccountUser | null> {
    const user = await this.db.getRepository(User).findOneBy({ id: userId });
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      language: user.language,
      emailVerifiedAt: user.emailVerifiedAt ?? null,
    };
  }

  async markEmailVerified(
    userId: string,
    email: string,
    at: Date,
    tx: TransactionContext,
  ): Promise<boolean> {
    const updated = await (tx as EntityManager)
      .getRepository(User)
      .update({ id: userId, email }, { emailVerifiedAt: at });
    return Boolean(updated.affected);
  }
}

import { Inject, Injectable } from '@nestjs/common';
import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { NewUser, User, UserCredentials } from '../domain/user.js';
import { UserStatus } from '../domain/users.enums.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from './ports/user.repository.js';

@Injectable()
export class UserAccountsService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  findById(id: string, tx?: TransactionContext): Promise<User | null> {
    return this.users.findById(id, tx);
  }

  findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    return this.users.findCredentialsByEmail(email);
  }

  existsByEmail(email: string): Promise<boolean> {
    return this.users.existsByEmail(email);
  }

  register(data: NewUser, tx: TransactionContext): Promise<User> {
    return this.users.insert(data, tx);
  }

  suspend(userId: string, tx: TransactionContext): Promise<void> {
    return this.users.updateStatus(userId, UserStatus.SUSPENDED, tx);
  }

  markEmailVerified(
    userId: string,
    email: string,
    at: Date,
    tx: TransactionContext,
  ): Promise<boolean> {
    return this.users.markEmailVerified(userId, email, at, tx);
  }

  findActiveAdminIds(tx: TransactionContext): Promise<string[]> {
    return this.users.findActiveAdminIds(tx);
  }

  recordFailedLogin(
    userId: string,
    maxAttempts: number,
    lockMilliseconds: number,
  ): Promise<Date | null> {
    return this.users.recordFailedLogin(userId, maxAttempts, lockMilliseconds);
  }

  clearLoginFailures(userId: string): Promise<void> {
    return this.users.clearLoginFailures(userId);
  }
}

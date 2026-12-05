import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  NewUser,
  User,
  UserCredentials,
  UserProfileChanges,
} from '../../domain/user.js';
import type { UserRole, UserStatus } from '../../domain/users.enums.js';

export interface UserPageFilters {
  skip: number;
  take: number;
  role?: UserRole;
  status?: UserStatus;
  search?: string;
}

export interface UserRepository {
  findById(id: string, tx?: TransactionContext): Promise<User | null>;
  findCredentialsByEmail(email: string): Promise<UserCredentials | null>;
  existsByEmail(email: string): Promise<boolean>;
  insert(data: NewUser, tx: TransactionContext): Promise<User>;
  updateProfile(
    id: string,
    changes: UserProfileChanges,
    tx: TransactionContext,
  ): Promise<User>;
  updateStatus(
    id: string,
    status: UserStatus,
    tx?: TransactionContext,
  ): Promise<void>;
  recordFailedLogin(
    id: string,
    maxAttempts: number,
    lockMilliseconds: number,
  ): Promise<Date | null>;
  clearLoginFailures(id: string): Promise<void>;
  markEmailVerified(
    id: string,
    email: string,
    at: Date,
    tx: TransactionContext,
  ): Promise<boolean>;
  findActiveAdminIds(tx: TransactionContext): Promise<string[]>;
  findPage(filters: UserPageFilters): Promise<Page<User>>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

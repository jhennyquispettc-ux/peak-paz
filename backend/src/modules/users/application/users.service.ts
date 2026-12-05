import { Inject, Injectable } from '@nestjs/common';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import {
  changesIdentity,
  type User,
  type UserProfileChanges,
} from '../domain/user.js';
import type { UserRole, UserStatus } from '../domain/users.enums.js';
import {
  CannotChangeOwnStatusError,
  UserNotFoundError,
  UserProfileLockedError,
} from '../domain/users.errors.js';
import {
  GUIDE_IDENTITY,
  type GuideIdentity,
} from './ports/guide-identity.port.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from './ports/user.repository.js';

export interface UserListQuery {
  skip: number;
  take: number;
  role?: UserRole;
  status?: UserStatus;
  search?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(GUIDE_IDENTITY) private readonly guideIdentity: GuideIdentity,
  ) {}

  getById(id: string): Promise<User> {
    return this.findOrFail(id);
  }

  updateProfile(id: string, changes: UserProfileChanges): Promise<User> {
    return this.unitOfWork.run(async (tx) => {
      const identityApproved = await this.guideIdentity.lockAndCheckApproved(
        id,
        tx,
      );
      const user = await this.users.findById(id, tx);
      if (!user) throw new UserNotFoundError();
      if (identityApproved && changesIdentity(user, changes)) {
        throw new UserProfileLockedError();
      }
      return this.users.updateProfile(id, changes, tx);
    });
  }

  list(query: UserListQuery): Promise<Page<User>> {
    return this.users.findPage(query);
  }

  async updateStatus(
    targetId: string,
    status: UserStatus,
    adminId: string,
  ): Promise<User> {
    if (targetId === adminId) throw new CannotChangeOwnStatusError();
    const user = await this.findOrFail(targetId);
    await this.users.updateStatus(user.id, status);
    return this.findOrFail(user.id);
  }

  private async findOrFail(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw new UserNotFoundError();
    return user;
  }
}

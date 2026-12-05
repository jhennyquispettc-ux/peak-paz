import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/unit-of-work.js';
import type { Page } from '../../../../common/domain/page.js';
import type {
  UserPageFilters,
  UserRepository,
} from '../../application/ports/user.repository.js';
import type {
  NewUser,
  User,
  UserCredentials,
  UserProfileChanges,
} from '../../domain/user.js';
import { UserRole, UserStatus } from '../../domain/users.enums.js';
import { toDomainCredentials, toDomainUser } from './user.mapper.js';
import { User as UserOrm } from './user.entity.js';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrm) private readonly repository: Repository<UserOrm>,
  ) {}

  private repo(tx?: TransactionContext): Repository<UserOrm> {
    return (
      (tx as EntityManager | undefined)?.getRepository(UserOrm) ??
      this.repository
    );
  }

  async findById(id: string, tx?: TransactionContext): Promise<User | null> {
    const found = await this.repo(tx).findOne({ where: { id } });
    return found ? toDomainUser(found) : null;
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const found = await this.repository
      .createQueryBuilder('user')
      .addSelect([
        'user.passwordHash',
        'user.failedLoginCount',
        'user.lockedUntil',
      ])
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
    return found ? toDomainCredentials(found) : null;
  }

  existsByEmail(email: string): Promise<boolean> {
    return this.repository
      .createQueryBuilder('user')
      .withDeleted()
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getExists();
  }

  async insert(data: NewUser, tx: TransactionContext): Promise<User> {
    const repository = this.repo(tx);
    return toDomainUser(await repository.save(repository.create(data)));
  }

  async updateProfile(
    id: string,
    changes: UserProfileChanges,
    tx: TransactionContext,
  ): Promise<User> {
    const repository = this.repo(tx);
    await repository.update(id, changes);
    return toDomainUser(await repository.findOneByOrFail({ id }));
  }

  async updateStatus(
    id: string,
    status: UserStatus,
    tx?: TransactionContext,
  ): Promise<void> {
    await this.repo(tx).update({ id }, { status });
  }

  async recordFailedLogin(
    id: string,
    maxAttempts: number,
    lockMilliseconds: number,
  ): Promise<Date | null> {
    const reachesLimit = '"failed_login_count" + 1 >= (:maxAttempts)::int';
    const result = await this.repository
      .createQueryBuilder()
      .update(UserOrm)
      .set({
        failedLoginCount: () =>
          `CASE WHEN ${reachesLimit} THEN 0 ELSE "failed_login_count" + 1 END`,
        lockedUntil: () =>
          `CASE WHEN ${reachesLimit} THEN (:lockedUntil)::timestamptz ELSE "locked_until" END`,
      })
      .where('id = :id', { id })
      .setParameters({
        maxAttempts,
        lockedUntil: new Date(Date.now() + lockMilliseconds),
      })
      .returning('locked_until')
      .execute();
    const rows = result.raw as Array<{ locked_until: Date | null }>;
    const lockedUntil = rows[0]?.locked_until ?? null;
    return lockedUntil && lockedUntil.getTime() > Date.now()
      ? lockedUntil
      : null;
  }

  async clearLoginFailures(id: string): Promise<void> {
    await this.repository.update(
      { id },
      { failedLoginCount: 0, lockedUntil: null },
    );
  }

  async markEmailVerified(
    id: string,
    email: string,
    at: Date,
    tx: TransactionContext,
  ): Promise<boolean> {
    const updated = await this.repo(tx).update(
      { id, email },
      { emailVerifiedAt: at },
    );
    return Boolean(updated.affected);
  }

  async findActiveAdminIds(tx: TransactionContext): Promise<string[]> {
    const admins = await this.repo(tx).find({
      where: { role: UserRole.ADMIN, status: UserStatus.ACTIVE },
    });
    return admins.map((admin) => admin.id);
  }

  async findPage(filters: UserPageFilters): Promise<Page<User>> {
    const query = this.repository
      .createQueryBuilder('user')
      .orderBy('user.createdAt', 'DESC')
      .skip(filters.skip)
      .take(filters.take);

    if (filters.role) {
      query.andWhere('user.role = :role', { role: filters.role });
    }
    if (filters.status) {
      query.andWhere('user.status = :status', { status: filters.status });
    }
    if (filters.search) {
      query.andWhere(
        '(user.email ILIKE :search OR user.firstName ILIKE :search OR user.lastName ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    const [items, total] = await query.getManyAndCount();
    return { items: items.map(toDomainUser), total };
  }
}

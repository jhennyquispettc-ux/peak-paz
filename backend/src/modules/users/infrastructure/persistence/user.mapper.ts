import type { User, UserCredentials } from '../../domain/user.js';
import type { User as UserOrm } from './user.entity.js';

export function toDomainUser(orm: UserOrm): User {
  return {
    id: orm.id,
    email: orm.email,
    emailVerifiedAt: orm.emailVerifiedAt ?? null,
    firstName: orm.firstName,
    lastName: orm.lastName,
    phone: orm.phone,
    country: orm.country,
    language: orm.language,
    role: orm.role,
    status: orm.status,
    createdAt: orm.createdAt,
  };
}

export function toDomainCredentials(orm: UserOrm): UserCredentials {
  return {
    ...toDomainUser(orm),
    passwordHash: orm.passwordHash,
    failedLoginCount: orm.failedLoginCount,
    lockedUntil: orm.lockedUntil,
  };
}

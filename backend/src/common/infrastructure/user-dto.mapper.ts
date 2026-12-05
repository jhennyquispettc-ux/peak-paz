import type { ProviderAccount } from '../domain/references.js';
import { UserDto } from '../../modules/users/infrastructure/http/dto/user.dto.js';
import type {
  Language,
  UserRole,
  UserStatus,
} from '../../modules/users/domain/users.enums.js';

export function toUserDto(account: ProviderAccount): UserDto {
  return {
    id: account.id,
    email: account.email,
    emailVerifiedAt: account.emailVerifiedAt,
    firstName: account.firstName,
    lastName: account.lastName,
    phone: account.phone,
    country: account.country,
    language: account.language as Language,
    role: account.role as UserRole,
    status: account.status as UserStatus,
    createdAt: account.createdAt,
  };
}

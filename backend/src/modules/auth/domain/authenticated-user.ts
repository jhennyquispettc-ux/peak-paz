import type { UserRole } from '../../users/domain/users.enums.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

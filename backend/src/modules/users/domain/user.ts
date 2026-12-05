import { Language, UserRole, UserStatus } from './users.enums.js';

export interface User {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
  firstName: string;
  lastName: string;
  phone: string | null;
  country: string | null;
  language: Language;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
}

export interface UserCredentials extends User {
  passwordHash: string;
  failedLoginCount: number;
  lockedUntil: Date | null;
}

export interface NewUser {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  country: string | null;
  language?: Language;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
}

export interface UserProfileChanges {
  firstName?: string;
  lastName?: string;
  phone?: string;
  country?: string;
  language?: Language;
}

export function changesIdentity(
  user: Pick<User, 'firstName' | 'lastName'>,
  changes: UserProfileChanges,
): boolean {
  return (
    (changes.firstName !== undefined && changes.firstName !== user.firstName) ||
    (changes.lastName !== undefined && changes.lastName !== user.lastName)
  );
}

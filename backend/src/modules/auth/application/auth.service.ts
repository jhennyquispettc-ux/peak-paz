import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  AgencyProfilesService,
  type AgencyRegistration,
} from '../../agencies/application/agency-profiles.service.js';
import {
  GuideProfilesService,
  type GuideRegistration,
} from '../../guides/application/guide-profiles.service.js';
import { UserAccountsService } from '../../users/application/user-accounts.service.js';
import type { NewUser, User } from '../../users/domain/user.js';
import {
  Language,
  UserRole,
  UserStatus,
} from '../../users/domain/users.enums.js';
import { AccountVerificationService } from '../../verification/application/account-verification.service.js';
import {
  AccountLockedError,
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  TaxIdAlreadyRegisteredError,
  UserSuspendedError,
} from '../domain/auth.errors.js';
import {
  isLocked,
  LOCK_MILLISECONDS,
  MAX_FAILED_LOGINS,
} from '../domain/login-lockout.js';
import type { TokenPayload } from '../domain/authenticated-user.js';
import {
  AUTH_SECURITY_EVENTS,
  type AuthSecurityEvents,
} from './ports/auth-security-events.port.js';
import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from './ports/password-hasher.port.js';
import { TOKEN_SIGNER, type TokenSigner } from './ports/token-signer.port.js';

export interface TouristRegistration {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  country?: string;
  language?: Language;
}

export type GuideAccountRegistration = TouristRegistration & GuideRegistration;
export type AgencyAccountRegistration = TouristRegistration &
  AgencyRegistration;

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthSession {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: User;
}

@Injectable()
export class AuthService {
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly users: UserAccountsService,
    private readonly verification: AccountVerificationService,
    private readonly guideProfiles: GuideProfilesService,
    private readonly agencyProfiles: AgencyProfilesService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PASSWORD_HASHER) private readonly passwords: PasswordHasher,
    @Inject(TOKEN_SIGNER) private readonly tokens: TokenSigner,
    @Inject(AUTH_SECURITY_EVENTS) private readonly events: AuthSecurityEvents,
  ) {
    this.dummyHash = this.passwords.hash('timing-equalizer-password');
  }

  async registerTourist(dto: TouristRegistration): Promise<AuthSession> {
    await this.assertEmailAvailable(dto.email);
    const data = await this.buildUser(dto, UserRole.TOURIST);
    const saved = await this.unitOfWork.run(async (tx) => {
      const created = await this.users.register(data, tx);
      await this.verification.enqueue(tx, created);
      return created;
    });
    return this.buildSession(saved);
  }

  async registerGuide(dto: GuideAccountRegistration): Promise<AuthSession> {
    await this.assertEmailAvailable(dto.email);
    const data = await this.buildUser(dto, UserRole.GUIDE);

    const saved = await this.unitOfWork.run(async (tx) => {
      const created = await this.users.register(data, tx);
      await this.guideProfiles.createForUser(tx, created.id, dto);
      await this.verification.enqueue(tx, created);
      return created;
    });
    return this.buildSession(saved);
  }

  async registerAgency(dto: AgencyAccountRegistration): Promise<AuthSession> {
    await this.assertEmailAvailable(dto.email);
    if (await this.agencyProfiles.existsByTaxId(dto.taxId)) {
      throw new TaxIdAlreadyRegisteredError();
    }
    const data = await this.buildUser(dto, UserRole.AGENCY);

    const saved = await this.unitOfWork.run(async (tx) => {
      const created = await this.users.register(data, tx);
      await this.agencyProfiles.createForUser(tx, created.id, dto);
      return created;
    });
    return this.buildSession(saved);
  }

  async login(dto: LoginCredentials, ip: string): Promise<AuthSession> {
    const user = await this.users.findCredentialsByEmail(dto.email);
    const lockedUntil = user?.lockedUntil ?? null;
    if (isLocked(lockedUntil, this.clock.now())) {
      this.events.loginFailed(dto.email, ip);
      throw new AccountLockedError(lockedUntil, this.clock.now());
    }

    const storedHash = user?.passwordHash ?? (await this.dummyHash);
    const passwordMatches = await this.passwords.verify(
      dto.password,
      storedHash,
    );

    if (!user || !passwordMatches) {
      throw await this.failedLogin(dto.email, ip, user?.id ?? null);
    }
    if (user.lockedUntil || user.failedLoginCount) {
      await this.users.clearLoginFailures(user.id);
    }
    if (user.status === UserStatus.SUSPENDED) {
      throw new UserSuspendedError();
    }

    return this.buildSession(user);
  }

  private async failedLogin(
    email: string,
    ip: string,
    userId: string | null,
  ): Promise<Error> {
    this.events.loginFailed(email, ip);
    if (userId) {
      const lockedUntil = await this.users.recordFailedLogin(
        userId,
        MAX_FAILED_LOGINS,
        LOCK_MILLISECONDS,
      );
      if (lockedUntil) {
        this.events.accountLocked(email, ip, lockedUntil);
        return new AccountLockedError(lockedUntil, this.clock.now());
      }
    }
    return new InvalidCredentialsError();
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.users.existsByEmail(email)) {
      throw new EmailAlreadyRegisteredError();
    }
  }

  private async buildUser(
    dto: TouristRegistration,
    role: UserRole,
  ): Promise<NewUser> {
    return {
      email: dto.email,
      passwordHash: await this.passwords.hash(dto.password),
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone ?? null,
      country: dto.country ?? null,
      language: dto.language,
      role,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: role === UserRole.AGENCY ? this.clock.now() : null,
    };
  }

  private async buildSession(user: User): Promise<AuthSession> {
    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return {
      accessToken: await this.tokens.sign(payload),
      tokenType: 'Bearer',
      expiresIn: this.tokens.expiresIn,
      user,
    };
  }
}

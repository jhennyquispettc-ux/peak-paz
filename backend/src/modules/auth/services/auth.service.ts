import { AccountVerificationService } from '../../verification/application/account-verification.service.js';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { SecurityEvents } from '../../../common/security/security-events.service.js';
import { AppConfig } from '../../../config/app.config.js';
import { RegisterAgencyDto } from '../../agencies/infrastructure/http/dto/register-agency.dto.js';
import { AgencyProfilesService } from '../../agencies/application/agency-profiles.service.js';
import { RegisterGuideDto } from '../../guides/infrastructure/http/dto/register-guide.dto.js';
import { GuideProfilesService } from '../../guides/application/guide-profiles.service.js';
import { UserDto } from '../../users/dto/user.dto.js';
import { User } from '../../users/entities/user.entity.js';
import { UsersRepository } from '../../users/repositories/users.repository.js';
import { UserRole, UserStatus } from '../../users/users.enums.js';
import { AuthResponseDto } from '../dto/auth-response.dto.js';
import { LoginDto } from '../dto/login.dto.js';
import { RegisterDto } from '../dto/register.dto.js';
import {
  AccountLockedException,
  EmailAlreadyRegisteredException,
  InvalidCredentialsException,
  TaxIdAlreadyRegisteredException,
  UserSuspendedException,
} from '../exceptions/auth.exceptions.js';
import { JwtPayload } from '../types/authenticated-user.js';
import { PasswordService } from './password.service.js';

const MAX_FAILED_LOGINS = 5;
const LOCK_MILLISECONDS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly verification: AccountVerificationService,
    private readonly users: UsersRepository,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly dataSource: DataSource,
    private readonly guideProfiles: GuideProfilesService,
    private readonly agencyProfiles: AgencyProfilesService,
    private readonly events: SecurityEvents,
  ) {
    this.dummyHash = this.passwords.hash('timing-equalizer-password');
  }

  async registerTourist(dto: RegisterDto): Promise<AuthResponseDto> {
    await this.assertEmailAvailable(dto.email);
    const user = await this.buildUser(dto, UserRole.TOURIST);
    const saved = await this.dataSource.transaction(async (manager) => {
      const created = await manager.getRepository(User).save(user);
      await this.verification.enqueue(manager, created);
      return created;
    });
    return this.buildSession(saved);
  }

  async registerGuide(dto: RegisterGuideDto): Promise<AuthResponseDto> {
    await this.assertEmailAvailable(dto.email);
    const user = await this.buildUser(dto, UserRole.GUIDE);

    const saved = await this.dataSource.transaction(async (manager) => {
      const created = await manager.getRepository(User).save(user);
      await this.guideProfiles.createForUser(manager, created.id, dto);
      await this.verification.enqueue(manager, created);
      return created;
    });
    return this.buildSession(saved);
  }

  async registerAgency(dto: RegisterAgencyDto): Promise<AuthResponseDto> {
    await this.assertEmailAvailable(dto.email);
    if (await this.agencyProfiles.existsByTaxId(dto.taxId)) {
      throw new TaxIdAlreadyRegisteredException();
    }
    const user = await this.buildUser(dto, UserRole.AGENCY);

    const saved = await this.dataSource.transaction(async (manager) => {
      const created = await manager.getRepository(User).save(user);
      await this.agencyProfiles.createForUser(manager, created.id, dto);
      return created;
    });
    return this.buildSession(saved);
  }

  async login(dto: LoginDto, ip: string): Promise<AuthResponseDto> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      this.events.loginFailed(dto.email, ip);
      throw new AccountLockedException(user.lockedUntil);
    }

    const storedHash = user?.passwordHash ?? (await this.dummyHash);
    const passwordMatches = await this.passwords.verify(
      dto.password,
      storedHash,
    );

    if (!user || !passwordMatches) {
      throw await this.failedLogin(dto.email, ip, user);
    }
    if (user.lockedUntil || user.failedLoginCount) {
      await this.users.clearLoginFailures(user.id);
    }
    if (user.status === UserStatus.SUSPENDED) {
      throw new UserSuspendedException();
    }

    return this.buildSession(user);
  }

  private async failedLogin(
    email: string,
    ip: string,
    user: User | null,
  ): Promise<Error> {
    this.events.loginFailed(email, ip);
    if (user) {
      const lockedUntil = await this.users.recordFailedLogin(
        user.id,
        MAX_FAILED_LOGINS,
        LOCK_MILLISECONDS,
      );
      if (lockedUntil) {
        this.events.accountLocked(email, ip, lockedUntil);
        return new AccountLockedException(lockedUntil);
      }
    }
    return new InvalidCredentialsException();
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.users.existsByEmail(email)) {
      throw new EmailAlreadyRegisteredException();
    }
  }

  private async buildUser(dto: RegisterDto, role: UserRole): Promise<User> {
    return this.users.create({
      email: dto.email,
      passwordHash: await this.passwords.hash(dto.password),
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone ?? null,
      country: dto.country ?? null,
      language: dto.language,
      role,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: role === UserRole.AGENCY ? new Date() : null,
    });
  }

  private async buildSession(user: User): Promise<AuthResponseDto> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      tokenType: 'Bearer',
      expiresIn: this.config.jwt.expiresIn,
      user: UserDto.fromEntity(user),
    };
  }
}

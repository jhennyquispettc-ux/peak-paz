import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { AppConfig } from '../../config/app.config.js';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { GuidesModule } from '../guides/guides.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthService } from './application/auth.service.js';
import { AUTH_SECURITY_EVENTS } from './application/ports/auth-security-events.port.js';
import { GUIDE_ACCESS_LOOKUP } from './application/ports/guide-access.port.js';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port.js';
import { TOKEN_SIGNER } from './application/ports/token-signer.port.js';
import { SessionAuthenticator } from './application/session-authenticator.service.js';
import { GuideAccessAdapter } from './infrastructure/adapters/guide-access.adapter.js';
import { AuthController } from './infrastructure/http/auth.controller.js';
import { JwtAuthGuard } from './infrastructure/http/jwt-auth.guard.js';
import { RolesGuard } from './infrastructure/http/roles.guard.js';
import { JwtTokenSigner } from './infrastructure/security/jwt-token-signer.js';
import { ScryptPasswordHasher } from './infrastructure/security/scrypt-password-hasher.js';
import { SecurityEventsAdapter } from './infrastructure/security/security-events.adapter.js';

@Module({
  imports: [
    UsersModule,
    GuidesModule,
    AgenciesModule,
    JwtModule.registerAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.jwt.secret,
        signOptions: {
          expiresIn: config.jwt.expiresIn as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: PASSWORD_HASHER, useClass: ScryptPasswordHasher },
    { provide: TOKEN_SIGNER, useClass: JwtTokenSigner },
    { provide: AUTH_SECURITY_EVENTS, useClass: SecurityEventsAdapter },
    { provide: GUIDE_ACCESS_LOOKUP, useClass: GuideAccessAdapter },
    AuthService,
    SessionAuthenticator,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [PASSWORD_HASHER],
})
export class AuthModule {}

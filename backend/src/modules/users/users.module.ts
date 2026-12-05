import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GuidesModule } from '../guides/guides.module.js';
import { GUIDE_IDENTITY } from './application/ports/guide-identity.port.js';
import { USER_REPOSITORY } from './application/ports/user.repository.js';
import { UserAccountsService } from './application/user-accounts.service.js';
import { UsersService } from './application/users.service.js';
import { GuideIdentityAdapter } from './infrastructure/adapters/guide-identity.adapter.js';
import { UsersController } from './infrastructure/http/users.controller.js';
import { TypeOrmUserRepository } from './infrastructure/persistence/typeorm-user.repository.js';
import { User } from './infrastructure/persistence/user.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([User]), GuidesModule],
  controllers: [UsersController],
  providers: [
    { provide: USER_REPOSITORY, useClass: TypeOrmUserRepository },
    { provide: GUIDE_IDENTITY, useClass: GuideIdentityAdapter },
    UsersService,
    UserAccountsService,
  ],
  exports: [UserAccountsService],
})
export class UsersModule {}

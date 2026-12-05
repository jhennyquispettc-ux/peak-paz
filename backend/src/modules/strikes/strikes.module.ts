import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { GuidesModule } from '../guides/guides.module.js';
import { COMPLAINT_REPOSITORY } from '../payments/application/ports/complaint.repository.js';
import { UsersModule } from '../users/users.module.js';
import { CancellationReviewsService } from './application/cancellation-reviews.service.js';
import { FinesService } from './application/fines.service.js';
import { ACCOUNT_SUSPENSION } from './application/ports/account-suspension.port.js';
import { CANCELLATION_REVIEW_REPOSITORY } from './application/ports/cancellation-review.repository.js';
import { COMPLAINT_DEDUCTIONS } from './application/ports/complaint-deductions.port.js';
import { SANCTIONED_PROVIDERS } from './application/ports/sanctioned-providers.port.js';
import { STRIKE_REPOSITORY } from './application/ports/strike.repository.js';
import { StrikeIssuerService } from './application/strike-issuer.service.js';
import { StrikePenaltiesService } from './application/strike-penalties.service.js';
import { StrikesService } from './application/strikes.service.js';
import { AccountSuspensionAdapter } from './infrastructure/adapters/account-suspension.adapter.js';
import { SanctionedProvidersAdapter } from './infrastructure/adapters/sanctioned-providers.adapter.js';
import { AdminSanctionsController } from './infrastructure/http/admin-sanctions.controller.js';
import { AgencySanctionsController } from './infrastructure/http/agency-sanctions.controller.js';
import { GuideSanctionsController } from './infrastructure/http/guide-sanctions.controller.js';
import { CancellationReview } from './infrastructure/persistence/cancellation-review.entity.js';
import { Complaint } from './infrastructure/persistence/complaint.entity.js';
import { Strike } from './infrastructure/persistence/strike.entity.js';
import { TypeOrmCancellationReviewRepository } from './infrastructure/persistence/typeorm-cancellation-review.repository.js';
import { TypeOrmComplaintDeductions } from './infrastructure/persistence/typeorm-complaint-deductions.repository.js';
import { TypeOrmComplaintRepository } from './infrastructure/persistence/typeorm-complaint.repository.js';
import { TypeOrmStrikeRepository } from './infrastructure/persistence/typeorm-strike.repository.js';
import { StrikeExpiryScheduler } from './infrastructure/scheduling/strike-expiry.scheduler.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Strike, CancellationReview, Complaint]),
    GuidesModule,
    AgenciesModule,
    UsersModule,
  ],
  controllers: [
    AdminSanctionsController,
    GuideSanctionsController,
    AgencySanctionsController,
  ],
  providers: [
    { provide: STRIKE_REPOSITORY, useClass: TypeOrmStrikeRepository },
    {
      provide: CANCELLATION_REVIEW_REPOSITORY,
      useClass: TypeOrmCancellationReviewRepository,
    },
    { provide: COMPLAINT_REPOSITORY, useClass: TypeOrmComplaintRepository },
    { provide: COMPLAINT_DEDUCTIONS, useClass: TypeOrmComplaintDeductions },
    { provide: SANCTIONED_PROVIDERS, useClass: SanctionedProvidersAdapter },
    { provide: ACCOUNT_SUSPENSION, useClass: AccountSuspensionAdapter },
    StrikePenaltiesService,
    FinesService,
    CancellationReviewsService,
    StrikesService,
    StrikeIssuerService,
    StrikeExpiryScheduler,
  ],
  exports: [
    CancellationReviewsService,
    FinesService,
    StrikeIssuerService,
    COMPLAINT_REPOSITORY,
  ],
})
export class StrikesModule {}

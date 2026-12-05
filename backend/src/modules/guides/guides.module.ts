import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoutesModule } from '../routes/routes.module.js';
import { GuideAvailabilityService } from './application/guide-availability.service.js';
import { GuideDirectoryService } from './application/guide-directory.service.js';
import { GuideProfilesService } from './application/guide-profiles.service.js';
import { GuideVerificationService } from './application/guide-verification.service.js';
import { GUIDE_DOCUMENT_REPOSITORY } from './application/ports/guide-document.repository.js';
import { GUIDE_ROUTE_CATALOG } from './application/ports/guide-route-catalog.port.js';
import { GUIDE_ROUTE_REPOSITORY } from './application/ports/guide-route.repository.js';
import { GUIDE_SCHEDULE_REPOSITORY } from './application/ports/guide-schedule.repository.js';
import { GUIDE_REPOSITORY } from './application/ports/guide.repository.js';
import { PublicGuidesService } from './application/public-guides.service.js';
import { GuideRouteCatalogAdapter } from './infrastructure/adapters/route-catalog.adapter.js';
import { AdminGuidesController } from './infrastructure/http/admin-guides.controller.js';
import { GuideAvailabilityController } from './infrastructure/http/guide-availability.controller.js';
import { GuideProfileController } from './infrastructure/http/guide-profile.controller.js';
import { PublicGuidesController } from './infrastructure/http/public-guides.controller.js';
import { GuideAvailability } from './infrastructure/persistence/guide-availability.entity.js';
import { GuideAvailableDate } from './infrastructure/persistence/guide-available-date.entity.js';
import { GuideCommitment } from './infrastructure/persistence/guide-commitment.entity.js';
import { GuideDocument } from './infrastructure/persistence/guide-document.entity.js';
import { GuideProfile } from './infrastructure/persistence/guide-profile.entity.js';
import { GuideRoute } from './infrastructure/persistence/guide-route.entity.js';
import { TypeOrmGuideDocumentRepository } from './infrastructure/persistence/typeorm-guide-document.repository.js';
import { TypeOrmGuideRouteRepository } from './infrastructure/persistence/typeorm-guide-route.repository.js';
import { TypeOrmGuideScheduleRepository } from './infrastructure/persistence/typeorm-guide-schedule.repository.js';
import { TypeOrmGuideRepository } from './infrastructure/persistence/typeorm-guide.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      GuideProfile,
      GuideDocument,
      GuideRoute,
      GuideAvailability,
      GuideAvailableDate,
      GuideCommitment,
    ]),
    RoutesModule,
  ],
  controllers: [
    GuideProfileController,
    GuideAvailabilityController,
    AdminGuidesController,
    PublicGuidesController,
  ],
  providers: [
    { provide: GUIDE_REPOSITORY, useClass: TypeOrmGuideRepository },
    {
      provide: GUIDE_DOCUMENT_REPOSITORY,
      useClass: TypeOrmGuideDocumentRepository,
    },
    { provide: GUIDE_ROUTE_REPOSITORY, useClass: TypeOrmGuideRouteRepository },
    {
      provide: GUIDE_SCHEDULE_REPOSITORY,
      useClass: TypeOrmGuideScheduleRepository,
    },
    { provide: GUIDE_ROUTE_CATALOG, useClass: GuideRouteCatalogAdapter },
    GuideProfilesService,
    GuideVerificationService,
    GuideAvailabilityService,
    GuideDirectoryService,
    PublicGuidesService,
  ],
  exports: [
    GUIDE_REPOSITORY,
    GUIDE_DOCUMENT_REPOSITORY,
    GuideProfilesService,
    GuideAvailabilityService,
    GuideDirectoryService,
  ],
})
export class GuidesModule {}

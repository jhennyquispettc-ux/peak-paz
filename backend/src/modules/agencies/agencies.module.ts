import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgencyDirectoryService } from './application/agency-directory.service.js';
import { AgencyProfilesService } from './application/agency-profiles.service.js';
import { AgencyVerificationService } from './application/agency-verification.service.js';
import { AGENCY_DOCUMENT_REPOSITORY } from './application/ports/agency-document.repository.js';
import { AGENCY_REPOSITORY } from './application/ports/agency.repository.js';
import { AdminAgenciesController } from './infrastructure/http/admin-agencies.controller.js';
import { AgencyProfileController } from './infrastructure/http/agency-profile.controller.js';
import { AgencyDocument } from './infrastructure/persistence/agency-document.entity.js';
import { Agency } from './infrastructure/persistence/agency.entity.js';
import { TypeOrmAgencyDocumentRepository } from './infrastructure/persistence/typeorm-agency-document.repository.js';
import { TypeOrmAgencyRepository } from './infrastructure/persistence/typeorm-agency.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([Agency, AgencyDocument])],
  controllers: [AgencyProfileController, AdminAgenciesController],
  providers: [
    { provide: AGENCY_REPOSITORY, useClass: TypeOrmAgencyRepository },
    {
      provide: AGENCY_DOCUMENT_REPOSITORY,
      useClass: TypeOrmAgencyDocumentRepository,
    },
    AgencyProfilesService,
    AgencyVerificationService,
    AgencyDirectoryService,
  ],
  exports: [
    AGENCY_REPOSITORY,
    AGENCY_DOCUMENT_REPOSITORY,
    AgencyProfilesService,
    AgencyDirectoryService,
  ],
})
export class AgenciesModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgenciesModule } from '../agencies/agencies.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { AgencyDeparturesService } from './application/agency-departures.service.js';
import { DeparturesService } from './application/departures.service.js';
import { AGENCY_DIRECTORY } from './application/ports/agency-directory.port.js';
import { GROUP_DEPARTURE_REPOSITORY } from './application/ports/group-departure.repository.js';
import { AgencyDirectoryAdapter } from './infrastructure/adapters/agency-directory.adapter.js';
import { AgencyDeparturesController } from './infrastructure/http/agency-departures.controller.js';
import { DeparturesController } from './infrastructure/http/departures.controller.js';
import { GroupDeparture } from './infrastructure/persistence/group-departure.entity.js';
import { TypeOrmGroupDepartureRepository } from './infrastructure/persistence/typeorm-group-departure.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([GroupDeparture]),
    AgenciesModule,
    BookingsModule,
  ],
  controllers: [DeparturesController, AgencyDeparturesController],
  providers: [
    {
      provide: GROUP_DEPARTURE_REPOSITORY,
      useClass: TypeOrmGroupDepartureRepository,
    },
    { provide: AGENCY_DIRECTORY, useClass: AgencyDirectoryAdapter },
    AgencyDeparturesService,
    DeparturesService,
  ],
  exports: [GROUP_DEPARTURE_REPOSITORY, AgencyDeparturesService],
})
export class GroupDeparturesModule {}

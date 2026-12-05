import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GuidesModule } from '../guides/guides.module.js';
import { RoutesModule } from '../routes/routes.module.js';
import { AdminBookingsService } from './application/admin-bookings.service.js';
import { BookingExpirationService } from './application/booking-expiration.service.js';
import { BookingRequestsService } from './application/booking-requests.service.js';
import { GuideAgendaService } from './application/guide-agenda.service.js';
import { GuideBookingsService } from './application/guide-bookings.service.js';
import { BOOKING_REPOSITORY } from './application/ports/booking.repository.js';
import { DISPUTE_REPOSITORY } from './application/ports/dispute.repository.js';
import { GUIDE_AGENDA_SOURCE } from './application/ports/guide-agenda-source.port.js';
import { GUIDE_DIRECTORY } from './application/ports/guide-directory.port.js';
import { RESCHEDULE_REPOSITORY } from './application/ports/reschedule.repository.js';
import { ROUTE_CATALOG } from './application/ports/route-catalog.port.js';
import { TOUR_HELP_REPOSITORY } from './application/ports/tour-help.repository.js';
import { ReschedulesService } from './application/reschedules.service.js';
import { TourChecksService } from './application/tour-checks.service.js';
import { TourHelpService } from './application/tour-help.service.js';
import { GuideAgendaAdapter } from './infrastructure/adapters/guide-agenda.adapter.js';
import { GuideDirectoryAdapter } from './infrastructure/adapters/guide-directory.adapter.js';
import { RouteCatalogAdapter } from './infrastructure/adapters/route-catalog.adapter.js';
import { AdminBookingsController } from './infrastructure/http/admin-bookings.controller.js';
import { BookingsController } from './infrastructure/http/bookings.controller.js';
import { GuideAgendaController } from './infrastructure/http/guide-agenda.controller.js';
import { GuideBookingsController } from './infrastructure/http/guide-bookings.controller.js';
import { ReschedulesController } from './infrastructure/http/reschedules.controller.js';
import { TourChecksController } from './infrastructure/http/tour-checks.controller.js';
import { TourHelpController } from './infrastructure/http/tour-help.controller.js';
import { Booking } from './infrastructure/persistence/booking.entity.js';
import { Dispute } from './infrastructure/persistence/dispute.entity.js';
import { Reschedule } from './infrastructure/persistence/reschedule.entity.js';
import { TourHelpRequest } from './infrastructure/persistence/tour-help-request.entity.js';
import { TypeOrmBookingRepository } from './infrastructure/persistence/typeorm-booking.repository.js';
import { TypeOrmDisputeRepository } from './infrastructure/persistence/typeorm-dispute.repository.js';
import { TypeOrmRescheduleRepository } from './infrastructure/persistence/typeorm-reschedule.repository.js';
import { TypeOrmTourHelpRepository } from './infrastructure/persistence/typeorm-tour-help.repository.js';
import {
  BookingExpirationScheduler,
  ReconfirmationAlertScheduler,
  RescheduleExpiryScheduler,
} from './infrastructure/scheduling/booking-schedulers.js';
import { GroupDeparture } from '../group-departures/infrastructure/persistence/group-departure.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Booking,
      Reschedule,
      GroupDeparture,
      Dispute,
      TourHelpRequest,
    ]),
    GuidesModule,
    RoutesModule,
  ],
  controllers: [
    BookingsController,
    GuideBookingsController,
    GuideAgendaController,
    AdminBookingsController,
    TourChecksController,
    TourHelpController,
    ReschedulesController,
  ],
  providers: [
    { provide: BOOKING_REPOSITORY, useClass: TypeOrmBookingRepository },
    { provide: DISPUTE_REPOSITORY, useClass: TypeOrmDisputeRepository },
    { provide: RESCHEDULE_REPOSITORY, useClass: TypeOrmRescheduleRepository },
    { provide: TOUR_HELP_REPOSITORY, useClass: TypeOrmTourHelpRepository },
    { provide: GUIDE_DIRECTORY, useClass: GuideDirectoryAdapter },
    { provide: ROUTE_CATALOG, useClass: RouteCatalogAdapter },
    { provide: GUIDE_AGENDA_SOURCE, useClass: GuideAgendaAdapter },
    AdminBookingsService,
    BookingRequestsService,
    GuideBookingsService,
    BookingExpirationService,
    GuideAgendaService,
    TourChecksService,
    TourHelpService,
    ReschedulesService,
    BookingExpirationScheduler,
    RescheduleExpiryScheduler,
    ReconfirmationAlertScheduler,
  ],
  exports: [
    BOOKING_REPOSITORY,
    DISPUTE_REPOSITORY,
    ROUTE_CATALOG,
    GUIDE_DIRECTORY,
    ReschedulesService,
  ],
})
export class BookingsModule {}

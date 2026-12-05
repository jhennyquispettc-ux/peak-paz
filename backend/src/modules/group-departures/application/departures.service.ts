import { Inject, Injectable } from '@nestjs/common';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import type { Page } from '../../../common/domain/page.js';
import { addMinutes } from '../../../common/time/la-paz-time.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  ROUTE_CATALOG,
  type RouteCatalog,
} from '../../bookings/application/ports/route-catalog.port.js';
import { generateBookingCode } from '../../bookings/domain/booking-code.js';
import type { Booking } from '../../bookings/domain/booking.js';
import {
  BookingSource,
  BookingStatus,
  BookingType,
} from '../../bookings/domain/bookings.enums.js';
import {
  isHiddenAgency,
  type DepartureView,
} from '../domain/group-departure.js';
import {
  AlreadyJoinedError,
  DepartureNotFoundError,
} from '../domain/group-departures.errors.js';
import { AgencyDeparturesService } from './agency-departures.service.js';
import {
  GROUP_DEPARTURE_REPOSITORY,
  type GroupDepartureRepository,
} from './ports/group-departure.repository.js';

export interface OpenDeparturesQuery {
  skip: number;
  take: number;
  routeSlug?: string;
}

@Injectable()
export class DeparturesService {
  constructor(
    @Inject(GROUP_DEPARTURE_REPOSITORY)
    private readonly departures: GroupDepartureRepository,
    private readonly agencyDepartures: AgencyDeparturesService,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(ROUTE_CATALOG) private readonly routes: RouteCatalog,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async listOpen(query: OpenDeparturesQuery): Promise<Page<DepartureView>> {
    const { items, total } = await this.departures.findOpenPage({
      skip: query.skip,
      take: query.take,
      routeSlug: query.routeSlug,
      now: this.clock.now(),
    });
    const seats = await this.bookings.seatsTakenByDeparture(
      items.map((departure) => departure.id),
    );
    return {
      items: items.map((departure) => ({
        ...departure,
        seatsTaken: seats.get(departure.id) ?? 0,
      })),
      total,
    };
  }

  async getById(id: string): Promise<DepartureView> {
    const departure = await this.departures.findById(id);
    if (!departure || isHiddenAgency(departure, this.clock.now())) {
      throw new DepartureNotFoundError();
    }
    const seats = await this.bookings.seatsTakenByDeparture([id]);
    return { ...departure, seatsTaken: seats.get(id) ?? 0 };
  }

  async join(
    touristId: string,
    id: string,
    peopleCount: number,
  ): Promise<Booking> {
    const paymentMinutes = await this.settings.getNumber('PAYMENT_WINDOW_MIN');

    const bookingId = await this.unitOfWork.run(async (tx) => {
      const departure = await this.departures.lockById(id, tx);
      if (!departure || isHiddenAgency(departure, this.clock.now())) {
        throw new DepartureNotFoundError();
      }

      if (await this.bookings.existsSeatHolding(id, touristId, tx)) {
        throw new AlreadyJoinedError();
      }
      await this.agencyDepartures.assertOpenWithSeats(
        departure,
        peopleCount,
        tx,
      );

      const now = this.clock.now();
      const interval = await this.routes.tourInterval(
        departure.routeId,
        departure.departureDate,
        departure.meetingTime,
        tx,
      );
      const saved = await this.bookings.insert(
        {
          code: generateBookingCode(),
          type: BookingType.GROUP,
          source: BookingSource.WEB,
          touristId,
          groupDepartureId: departure.id,
          peopleCount,
          totalAmount: departure.pricePerPerson * peopleCount,
          endsAt: interval.endsAt,
          status: BookingStatus.ACCEPTED,
          acceptedAt: now,
          payBy: addMinutes(now, paymentMinutes),
        },
        tx,
      );
      return saved.id;
    });

    const booking = await this.bookings.findDetailById(bookingId);
    return booking!;
  }
}

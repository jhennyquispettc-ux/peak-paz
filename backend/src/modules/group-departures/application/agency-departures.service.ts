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
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  RouteNotFoundError,
  StartTimeOutsideWindowError,
} from '../../../common/domain/catalog-errors.js';
import type { RouteRules } from '../../../common/domain/references.js';
import {
  addMinutes,
  laPazInstant,
  toMinutes,
} from '../../../common/time/la-paz-time.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import {
  ROUTE_CATALOG,
  type RouteCatalog,
} from '../../bookings/application/ports/route-catalog.port.js';
import { AgencyNotFoundError } from '../../agencies/domain/agencies.errors.js';
import { generateBookingCode } from '../../bookings/domain/booking-code.js';
import { ProviderNotApprovedError } from '../../verification/domain/verification.errors.js';
import {
  BookingSource,
  BookingStatus,
  BookingType,
} from '../../bookings/domain/bookings.enums.js';
import type {
  DepartureView,
  GroupDeparture,
} from '../domain/group-departure.js';
import { GroupDepartureStatus } from '../domain/group-departures.enums.js';
import {
  AgencyDocumentsExpiredError,
  DepartureClosedError,
  DepartureNotFoundError,
  DepartureTooSoonError,
  InvalidGroupSizeError,
  NotEnoughSeatsError,
  PriceBelowMinimumError,
} from '../domain/group-departures.errors.js';
import {
  toAgencyDepartureView,
  type AgencyDepartureView,
} from '../domain/participants.js';
import {
  AGENCY_DIRECTORY,
  type AgencyDirectory,
} from './ports/agency-directory.port.js';
import {
  GROUP_DEPARTURE_REPOSITORY,
  type GroupDepartureRepository,
} from './ports/group-departure.repository.js';

export interface CreateDepartureInput {
  routeId: string;
  departureDate: string;
  meetingTime: string;
  meetingPoint: string;
  pricePerPerson: number;
  minPeople?: number;
  maxPeople: number;
  guideName: string;
}

export interface ManualBookingInput {
  peopleCount: number;
  contact: string;
}

@Injectable()
export class AgencyDeparturesService {
  constructor(
    @Inject(GROUP_DEPARTURE_REPOSITORY)
    private readonly departures: GroupDepartureRepository,
    @Inject(AGENCY_DIRECTORY) private readonly agencies: AgencyDirectory,
    @Inject(ROUTE_CATALOG) private readonly routes: RouteCatalog,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(
    userId: string,
    input: CreateDepartureInput,
  ): Promise<DepartureView> {
    const agencyId = await this.approvedAgencyId(userId);
    const route = await this.routes.findPublished(input.routeId);
    if (!route?.isPublished) throw new RouteNotFoundError();

    this.assertWindow(route, input.meetingTime);
    if (input.pricePerPerson < route.groupMinPrice) {
      throw new PriceBelowMinimumError(route.groupMinPrice);
    }

    const platformMin = await this.settings.getNumber('GROUP_MIN_PEOPLE');
    const minPeople = input.minPeople ?? platformMin;
    if (minPeople < platformMin) {
      throw new InvalidGroupSizeError(
        `A departure needs at least ${platformMin} people to happen.`,
      );
    }
    if (input.maxPeople < minPeople || input.maxPeople > route.groupMaxPeople) {
      throw new InvalidGroupSizeError(
        `The maximum must be between ${minPeople} and ${route.groupMaxPeople} people.`,
      );
    }

    const closeHours = await this.settings.getNumber('GROUP_CLOSE_HOURS');
    const closesAt = addMinutes(
      laPazInstant(input.departureDate, input.meetingTime),
      -closeHours * 60,
    );
    if (closesAt <= this.clock.now()) {
      throw new DepartureTooSoonError(closeHours);
    }

    const saved = await this.departures.insert({
      agencyId,
      routeId: route.id,
      departureDate: input.departureDate,
      meetingTime: input.meetingTime,
      meetingPoint: input.meetingPoint,
      pricePerPerson: input.pricePerPerson,
      minPeople,
      maxPeople: input.maxPeople,
      guideName: input.guideName,
      status: GroupDepartureStatus.PUBLISHED,
      closesAt,
    });
    const departure = await this.departures.findById(saved.id);
    return { ...departure!, seatsTaken: 0 };
  }

  async listMine(userId: string): Promise<DepartureView[]> {
    const agencyId = await this.agencyId(userId);
    const departures = await this.departures.findByAgency(agencyId);
    const seats = await this.bookings.seatsTakenByDeparture(
      departures.map((departure) => departure.id),
    );
    return departures.map((departure) => ({
      ...departure,
      seatsTaken: seats.get(departure.id) ?? 0,
    }));
  }

  async getMine(userId: string, id: string): Promise<AgencyDepartureView> {
    const departure = await this.findMine(userId, id);
    return toAgencyDepartureView(
      departure,
      await this.bookings.findByDeparture(departure.id),
    );
  }

  async addManualBooking(
    userId: string,
    id: string,
    input: ManualBookingInput,
  ): Promise<AgencyDepartureView> {
    const agencyId = await this.agencyId(userId);

    await this.unitOfWork.run(async (tx) => {
      const departure = await this.departures.lockById(id, tx);
      if (!departure || departure.agencyId !== agencyId) {
        throw new DepartureNotFoundError();
      }
      await this.assertOpenWithSeats(departure, input.peopleCount, tx);

      const now = this.clock.now();
      const interval = await this.routes.tourInterval(
        departure.routeId,
        departure.departureDate,
        departure.meetingTime,
        tx,
      );
      await this.bookings.insert(
        {
          code: generateBookingCode(),
          type: BookingType.GROUP,
          source: BookingSource.MANUAL,
          touristId: null,
          manualContact: input.contact,
          groupDepartureId: departure.id,
          peopleCount: input.peopleCount,
          totalAmount: departure.pricePerPerson * input.peopleCount,
          endsAt: interval.endsAt,
          status: BookingStatus.CONFIRMED,
          acceptedAt: now,
          confirmedAt: now,
        },
        tx,
      );
    });
    return this.getMine(userId, id);
  }

  async assertOpenWithSeats(
    departure: GroupDeparture,
    people: number,
    tx: TransactionContext,
  ): Promise<void> {
    if (
      departure.status !== GroupDepartureStatus.PUBLISHED ||
      departure.closesAt <= this.clock.now()
    ) {
      throw new DepartureClosedError();
    }
    const taken =
      (await this.bookings.seatsTakenByDeparture([departure.id], tx)).get(
        departure.id,
      ) ?? 0;
    const left = departure.maxPeople - taken;
    if (people > left) throw new NotEnoughSeatsError(Math.max(left, 0));
  }

  async findMine(userId: string, id: string): Promise<GroupDeparture> {
    const agencyId = await this.agencyId(userId);
    const departure = await this.departures.findById(id);
    if (!departure || departure.agencyId !== agencyId) {
      throw new DepartureNotFoundError();
    }
    return departure;
  }

  private assertWindow(route: RouteRules, time: string): void {
    const from = route.startTimeFrom.slice(0, 5);
    const to = route.startTimeTo.slice(0, 5);
    const minutes = toMinutes(time);
    if (minutes < toMinutes(from) || minutes > toMinutes(to)) {
      throw new StartTimeOutsideWindowError(from, to);
    }
  }

  private async agencyId(userId: string): Promise<string> {
    const agencyId = await this.agencies.findIdByUserId(userId);
    if (!agencyId) throw new AgencyNotFoundError();
    return agencyId;
  }

  private async approvedAgencyId(userId: string): Promise<string> {
    const eligibility = await this.agencies.findPublishingEligibility(userId);
    if (!eligibility) throw new AgencyNotFoundError();
    if (!eligibility.approved) throw new ProviderNotApprovedError();
    if (!eligibility.documentsCurrent) {
      throw new AgencyDocumentsExpiredError();
    }
    return eligibility.agencyId;
  }
}

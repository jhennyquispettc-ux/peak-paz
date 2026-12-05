import { Inject, Injectable } from '@nestjs/common';
import {
  APP_LOGGER,
  type AppLogger,
} from '../../../common/application/ports/app-logger.port.js';
import {
  CLOCK,
  type Clock,
} from '../../../common/application/ports/clock.port.js';
import {
  NOTIFICATIONS,
  type Notifications,
} from '../../../common/application/ports/notifications.port.js';
import {
  UNIT_OF_WORK,
  type TransactionContext,
  type UnitOfWork,
} from '../../../common/application/unit-of-work.js';
import {
  laPazInstant,
  todayInLaPaz,
} from '../../../common/time/la-paz-time.js';
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from '../../bookings/application/ports/booking.repository.js';
import { bookingNotice } from '../../bookings/domain/booking-rules.js';
import {
  BookingSource,
  BookingStatus,
} from '../../bookings/domain/bookings.enums.js';
import { InvalidBookingStatusError } from '../../bookings/domain/bookings.errors.js';
import { AgencyDeparturesService } from '../../group-departures/application/agency-departures.service.js';
import {
  GROUP_DEPARTURE_REPOSITORY,
  type GroupDepartureRepository,
} from '../../group-departures/application/ports/group-departure.repository.js';
import type { GroupDeparture } from '../../group-departures/domain/group-departure.js';
import { GroupDepartureStatus } from '../../group-departures/domain/group-departures.enums.js';
import { DepartureNotFoundError } from '../../group-departures/domain/group-departures.errors.js';
import type { AgencyDepartureView } from '../../group-departures/domain/participants.js';
import { round2 } from '../domain/money.js';
import { RefundReason } from '../domain/payments.enums.js';
import { TourAlreadyStartedError } from '../domain/payments.errors.js';
import { BookingCancellationService } from './booking-cancellation.service.js';
import {
  CANCELLATION_CASES,
  type CancellationCases,
} from './ports/sanctions.port.js';

const SUSPENDED_REASON = 'La agencia fue suspendida por la plataforma';
const MINIMUM_REASON =
  'The departure did not reach the minimum number of people.';
const OPEN_BOOKING_STATUSES = new Set([
  BookingStatus.ACCEPTED,
  BookingStatus.CONFIRMED,
]);

export interface ClosingSummary {
  confirmed: number;
  cancelled: number;
}

@Injectable()
export class DepartureLifecycleService {
  constructor(
    @Inject(GROUP_DEPARTURE_REPOSITORY)
    private readonly departures: GroupDepartureRepository,
    private readonly agencyDepartures: AgencyDeparturesService,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    private readonly cancellations: BookingCancellationService,
    @Inject(CANCELLATION_CASES) private readonly cases: CancellationCases,
    @Inject(NOTIFICATIONS) private readonly notices: Notifications,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(APP_LOGGER) private readonly logger: AppLogger,
  ) {}

  completeFinishedDepartures(): Promise<number> {
    return this.departures.completeFinished(todayInLaPaz(this.clock.now()));
  }

  async closeDue(now: Date): Promise<ClosingSummary> {
    const summary: ClosingSummary = { confirmed: 0, cancelled: 0 };
    for (const id of await this.departures.findDueToCloseIds(now)) {
      await this.unitOfWork.run(async (tx) => {
        const departure = await this.departures.lockById(id, tx);
        if (departure?.status !== GroupDepartureStatus.PUBLISHED) return;

        const bookings = await this.bookings.findByDeparture(id, tx);
        for (const booking of bookings) {
          if (booking.status === BookingStatus.ACCEPTED) {
            booking.status = BookingStatus.EXPIRED;
            await this.bookings.save(booking, tx);
          }
        }
        const confirmedSeats = bookings
          .filter((booking) => booking.status === BookingStatus.CONFIRMED)
          .reduce((total, booking) => total + booking.peopleCount, 0);

        if (confirmedSeats >= departure.minPeople) {
          departure.status = GroupDepartureStatus.CONFIRMED;
          await this.departures.save(departure, tx);
          for (const booking of bookings) {
            if (booking.status !== BookingStatus.CONFIRMED) continue;
            booking.groupDeparture = departure;
            await this.notices.notify(
              tx,
              booking.touristId,
              'DEPARTURE_CONFIRMED',
              bookingNotice(booking),
            );
          }
          summary.confirmed++;
          return;
        }
        await this.cancelAll(
          departure,
          GroupDepartureStatus.CANCELLED_MIN_NOT_REACHED,
          BookingStatus.CANCELLED_BY_PROVIDER,
          RefundReason.MINIMUM_NOT_REACHED,
          MINIMUM_REASON,
          now,
          tx,
        );
        summary.cancelled++;
      });
    }
    if (summary.confirmed + summary.cancelled > 0) {
      this.logger.log(
        `Departures closed: ${summary.confirmed} confirmed, ${summary.cancelled} cancelled`,
        DepartureLifecycleService.name,
      );
    }
    return summary;
  }

  async cancelForSuspendedAgencies(now: Date): Promise<number> {
    let cancelled = 0;
    for (const { id } of await this.departures.findOpenOfSuspendedAgencies(
      now,
    )) {
      await this.unitOfWork.run(async (tx) => {
        const departure = await this.departures.lockById(id, tx);
        if (
          !departure ||
          (departure.status !== GroupDepartureStatus.PUBLISHED &&
            departure.status !== GroupDepartureStatus.CONFIRMED)
        ) {
          return;
        }
        await this.cancelAll(
          departure,
          GroupDepartureStatus.CANCELLED_BY_AGENCY,
          BookingStatus.CANCELLED_BY_PROVIDER,
          RefundReason.PROVIDER_CANCELLATION,
          SUSPENDED_REASON,
          now,
          tx,
        );
        cancelled++;
      });
    }
    if (cancelled > 0) {
      this.logger.log(
        `${cancelled} departures of suspended agencies cancelled`,
        DepartureLifecycleService.name,
      );
    }
    return cancelled;
  }

  async cancelByAgency(
    userId: string,
    id: string,
    reason: string,
    weather: boolean,
    evidence?: UploadedFileData,
  ): Promise<AgencyDepartureView> {
    const owned = await this.agencyDepartures.findMine(userId, id);
    const stored = await this.cases.storeEvidence(
      `agencies/${owned.agency!.id}`,
      evidence,
    );

    try {
      await this.unitOfWork.run(async (tx) => {
        const departure = await this.departures.lockById(owned.id, tx);
        if (!departure) throw new DepartureNotFoundError();
        const cancellable = [
          GroupDepartureStatus.PUBLISHED,
          GroupDepartureStatus.CONFIRMED,
        ];
        if (!cancellable.includes(departure.status)) {
          throw new InvalidBookingStatusError(departure.status);
        }
        const now = this.clock.now();
        if (
          laPazInstant(departure.departureDate, departure.meetingTime) <= now
        ) {
          throw new TourAlreadyStartedError();
        }
        const fineBaseAmount = round2(
          (await this.bookings.findByDeparture(departure.id, tx))
            .filter(
              (booking) =>
                booking.status === BookingStatus.CONFIRMED &&
                booking.source === BookingSource.WEB,
            )
            .reduce((total, booking) => total + booking.totalAmount, 0),
        );
        await this.cancelAll(
          departure,
          weather
            ? GroupDepartureStatus.CANCELLED_WEATHER
            : GroupDepartureStatus.CANCELLED_BY_AGENCY,
          weather
            ? BookingStatus.CANCELLED_WEATHER
            : BookingStatus.CANCELLED_BY_PROVIDER,
          weather ? RefundReason.WEATHER : RefundReason.PROVIDER_CANCELLATION,
          reason,
          now,
          tx,
        );
        await this.cases.openForDeparture(
          { groupDepartureId: departure.id, reason, fineBaseAmount },
          stored,
          tx,
        );
      });
    } catch (error) {
      await this.cases.discardEvidence(stored);
      throw error;
    }
    return this.agencyDepartures.getMine(userId, id);
  }

  private async cancelAll(
    departure: GroupDeparture,
    departureStatus: GroupDepartureStatus,
    bookingStatus: BookingStatus,
    refundReason: RefundReason,
    reason: string,
    now: Date,
    tx: TransactionContext,
  ): Promise<void> {
    const bookings = await this.bookings.findByDeparture(departure.id, tx);
    for (const booking of bookings) {
      if (!OPEN_BOOKING_STATUSES.has(booking.status)) continue;
      booking.groupDeparture = departure;
      await this.cancellations.cancelForProvider(
        booking,
        bookingStatus,
        refundReason,
        reason,
        now,
        tx,
      );
    }
    departure.status = departureStatus;
    await this.departures.save(departure, tx);
  }
}

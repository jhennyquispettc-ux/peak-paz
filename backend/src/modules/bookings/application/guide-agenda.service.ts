import { Inject, Injectable } from '@nestjs/common';
import {
  PLATFORM_SETTINGS,
  type PlatformSettings,
} from '../../../common/application/ports/platform-settings.port.js';
import { GuideNotFoundError } from '../../../common/domain/catalog-errors.js';
import { addDays, laPazInstant } from '../../../common/time/la-paz-time.js';
import type { Booking } from '../domain/booking.js';
import { InvalidDateRangeError } from '../domain/bookings.errors.js';
import {
  BOOKING_REPOSITORY,
  type BookingRepository,
} from './ports/booking.repository.js';
import {
  GUIDE_AGENDA_SOURCE,
  type GuideAgendaSlice,
  type GuideAgendaSource,
} from './ports/guide-agenda-source.port.js';

const MAX_RANGE_DAYS = 62;

export interface AgendaBooking {
  id: string;
  code: string;
  status: Booking['status'];
  routeNameEs: string;
  peopleCount: number;
  startsAt: Date;
  endsAt: Date;
}

export interface GuideAgenda {
  mode: string;
  from: string;
  to: string;
  bufferMinutes: number;
  windows: GuideAgendaSlice['windows'];
  commitments: GuideAgendaSlice['commitments'];
  bookings: AgendaBooking[];
}

@Injectable()
export class GuideAgendaService {
  constructor(
    @Inject(GUIDE_AGENDA_SOURCE) private readonly agenda: GuideAgendaSource,
    @Inject(BOOKING_REPOSITORY) private readonly bookings: BookingRepository,
    @Inject(PLATFORM_SETTINGS) private readonly settings: PlatformSettings,
  ) {}

  async get(userId: string, from: string, to: string): Promise<GuideAgenda> {
    if (from > to || addDays(from, MAX_RANGE_DAYS) < to) {
      throw new InvalidDateRangeError(MAX_RANGE_DAYS);
    }
    const rangeStart = laPazInstant(from, '00:00');
    const rangeEnd = laPazInstant(addDays(to, 1), '00:00');
    const slice = await this.agenda.load(
      userId,
      from,
      to,
      rangeStart,
      rangeEnd,
    );
    if (!slice) throw new GuideNotFoundError();

    const [bookings, bufferMinutes] = await Promise.all([
      this.bookings.findInRange(slice.guideProfileId, rangeStart, rangeEnd),
      this.settings.getNumber('SCHEDULE_BUFFER_MIN'),
    ]);

    return {
      mode: slice.mode,
      from,
      to,
      bufferMinutes,
      windows: slice.windows,
      commitments: slice.commitments,
      bookings: bookings.map((booking) => ({
        id: booking.id,
        code: booking.code,
        status: booking.status,
        routeNameEs: booking.route!.nameEs,
        peopleCount: booking.peopleCount,
        startsAt: laPazInstant(booking.tourDate!, booking.startTime!),
        endsAt:
          booking.endsAt ??
          laPazInstant(
            addDays(booking.tourDate!, booking.route!.days),
            '00:00',
          ),
      })),
    };
  }
}

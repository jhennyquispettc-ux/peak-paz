import type { Booking, NewBooking } from '../../bookings/domain/booking.js';
import type { BookingRepository } from '../../bookings/application/ports/booking.repository.js';
import type { RouteCatalog } from '../../bookings/application/ports/route-catalog.port.js';
import {
  BookingSource,
  BookingStatus,
  BookingType,
} from '../../bookings/domain/bookings.enums.js';
import type { GroupDeparture } from '../domain/group-departure.js';
import { GroupDepartureStatus } from '../domain/group-departures.enums.js';
import {
  AlreadyJoinedError,
  DepartureClosedError,
  DepartureNotFoundError,
  NotEnoughSeatsError,
} from '../domain/group-departures.errors.js';
import { AgencyDeparturesService } from './agency-departures.service.js';
import { DeparturesService } from './departures.service.js';
import type { GroupDepartureRepository } from './ports/group-departure.repository.js';

const NOW = new Date('2026-12-01T12:00:00Z');

function departure(overrides: Partial<GroupDeparture> = {}): GroupDeparture {
  return {
    id: 'departure-1',
    agencyId: 'agency-1',
    agency: {
      id: 'agency-1',
      userId: 'agency-user',
      legalName: 'Andes',
      ratingAverage: 0,
      hiddenUntil: null,
    },
    routeId: 'route-1',
    departureDate: '2026-12-12',
    meetingTime: '07:00:00',
    meetingPoint: 'Plaza',
    pricePerPerson: 100,
    minPeople: 3,
    maxPeople: 8,
    guideName: 'Juan',
    status: GroupDepartureStatus.PUBLISHED,
    closesAt: new Date('2026-12-10T11:00:00Z'),
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function build(options: {
  departure?: GroupDeparture | null;
  seatsTaken?: number;
  alreadyJoined?: boolean;
}) {
  const inserted: NewBooking[] = [];
  const found =
    options.departure === undefined ? departure() : options.departure;
  const departures = {
    lockById: () => Promise.resolve(found),
  } as unknown as GroupDepartureRepository;
  const bookings = {
    seatsTakenByDeparture: () =>
      Promise.resolve(new Map([['departure-1', options.seatsTaken ?? 0]])),
    existsSeatHolding: () => Promise.resolve(options.alreadyJoined ?? false),
    insert: (data: NewBooking) => {
      inserted.push(data);
      return Promise.resolve({ id: 'booking-1', ...data } as Booking);
    },
    findDetailById: (id: string) =>
      Promise.resolve({ id, status: BookingStatus.ACCEPTED } as Booking),
  } as unknown as BookingRepository;
  const routes = {
    tourInterval: () =>
      Promise.resolve({
        startsAt: new Date('2026-12-12T11:00:00Z'),
        endsAt: new Date('2026-12-12T20:00:00Z'),
      }),
  } as unknown as RouteCatalog;
  const settings = { getNumber: () => Promise.resolve(60) };
  const unitOfWork = { run: <T>(work: (tx: object) => Promise<T>) => work({}) };
  const clock = { now: () => NOW };
  const agencyDepartures = new AgencyDeparturesService(
    departures,
    undefined as never,
    routes,
    bookings,
    settings,
    unitOfWork,
    clock,
  );
  const service = new DeparturesService(
    departures,
    agencyDepartures,
    bookings,
    routes,
    settings,
    unitOfWork,
    clock,
  );
  return { service, inserted };
}

describe('DeparturesService.join', () => {
  it('opens the payment window with an accepted web booking', async () => {
    const { service, inserted } = build({ seatsTaken: 2 });

    const booking = await service.join('tourist-1', 'departure-1', 3);

    expect(booking.id).toBe('booking-1');
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      type: BookingType.GROUP,
      source: BookingSource.WEB,
      status: BookingStatus.ACCEPTED,
      touristId: 'tourist-1',
      groupDepartureId: 'departure-1',
      peopleCount: 3,
      totalAmount: 300,
    });
    expect(inserted[0].payBy).toEqual(new Date('2026-12-01T13:00:00Z'));
  });

  it('refuses a tourist who already holds seats', async () => {
    const { service } = build({ alreadyJoined: true });
    await expect(
      service.join('tourist-1', 'departure-1', 1),
    ).rejects.toBeInstanceOf(AlreadyJoinedError);
  });

  it('refuses when fewer seats are left than requested', async () => {
    const { service } = build({ seatsTaken: 7 });
    await expect(service.join('tourist-1', 'departure-1', 2)).rejects.toThrow(
      new NotEnoughSeatsError(1),
    );
  });

  it('refuses a departure that stopped accepting sign ups', async () => {
    const { service } = build({
      departure: departure({ closesAt: new Date('2026-11-30T00:00:00Z') }),
    });
    await expect(
      service.join('tourist-1', 'departure-1', 1),
    ).rejects.toBeInstanceOf(DepartureClosedError);
  });

  it('hides the departures of a sanctioned agency', async () => {
    const hidden = departure();
    hidden.agency!.hiddenUntil = new Date('2026-12-05T00:00:00Z');
    const { service } = build({ departure: hidden });
    await expect(
      service.join('tourist-1', 'departure-1', 1),
    ).rejects.toBeInstanceOf(DepartureNotFoundError);
  });

  it('answers not found when the departure does not exist', async () => {
    const { service } = build({ departure: null });
    await expect(
      service.join('tourist-1', 'departure-1', 1),
    ).rejects.toBeInstanceOf(DepartureNotFoundError);
  });
});

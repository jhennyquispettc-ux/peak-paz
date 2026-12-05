import type { Booking } from '../../bookings/domain/booking.js';
import {
  BookingSource,
  BookingStatus,
  BookingType,
} from '../../bookings/domain/bookings.enums.js';
import type { GroupDeparture } from './group-departure.js';
import { GroupDepartureStatus } from './group-departures.enums.js';
import { toAgencyDepartureView } from './participants.js';

const departure: GroupDeparture = {
  id: 'departure-1',
  agencyId: 'agency-1',
  routeId: 'route-1',
  route: {
    id: 'route-1',
    slug: 'muela',
    nameEs: 'Muela',
    nameEn: 'Muela',
    difficulty: 'EASY',
    days: 1,
    startLatitude: 0,
    startLongitude: 0,
  },
  agency: {
    id: 'agency-1',
    userId: 'user-1',
    legalName: 'Andes',
    ratingAverage: 0,
    hiddenUntil: null,
  },
  departureDate: '2026-12-12',
  meetingTime: '07:00:00',
  meetingPoint: 'Plaza',
  guideName: 'Juan',
  pricePerPerson: 100,
  minPeople: 3,
  maxPeople: 8,
  status: GroupDepartureStatus.PUBLISHED,
  closesAt: new Date('2026-12-10T11:00:00Z'),
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
};

function booking(
  status: BookingStatus,
  source: BookingSource,
  people: number,
): Booking {
  return {
    id: `${status}-${source}`,
    code: 'PP-AAAA2222',
    type: BookingType.GROUP,
    status,
    source,
    peopleCount: people,
    manualContact: source === BookingSource.MANUAL ? 'Carlos, 70000000' : null,
    tourist:
      source === BookingSource.WEB
        ? {
            firstName: 'Ana',
            lastName: 'Demo',
            email: 'ana@example.com',
            phone: '+591 70000000',
            country: null,
            language: 'es',
          }
        : null,
  } as Booking;
}

describe('toAgencyDepartureView', () => {
  it('counts held seats and shows contact data only for paid sign ups', () => {
    const view = toAgencyDepartureView(departure, [
      booking(BookingStatus.CONFIRMED, BookingSource.WEB, 2),
      booking(BookingStatus.ACCEPTED, BookingSource.WEB, 1),
      booking(BookingStatus.EXPIRED, BookingSource.WEB, 4),
      booking(BookingStatus.CONFIRMED, BookingSource.MANUAL, 1),
    ]);

    expect(view.seatsTaken).toBe(4);
    expect(view.participants.map((item) => item.contact)).toEqual([
      'ana@example.com, +591 70000000',
      null,
      null,
      'Carlos, 70000000',
    ]);
    expect(view.participants[3].name).toBe('Reserva manual');
  });
});

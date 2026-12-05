import type { DepartureView } from '../../../domain/group-departure.js';
import { GroupDepartureStatus } from '../../../domain/group-departures.enums.js';
import { DepartureDto } from './departure.dto.js';

describe('DepartureDto.fromView', () => {
  const view = {
    id: 'departure-1',
    route: {
      id: 'route-1',
      slug: 'muela',
      nameEs: 'Muela',
      difficulty: 'EASY',
      days: 1,
    },
    agency: { id: 'agency-1', legalName: 'Andes', ratingAverage: 4.5 },
    departureDate: '2026-12-12',
    meetingTime: '07:00:00',
    meetingPoint: 'Plaza',
    guideName: 'Juan',
    pricePerPerson: 100,
    minPeople: 3,
    maxPeople: 8,
    status: GroupDepartureStatus.PUBLISHED,
    closesAt: new Date('2026-12-10T11:00:00Z'),
    seatsTaken: 4,
  } as unknown as DepartureView;

  it('shows the time without seconds and the seats that are left', () => {
    const dto = DepartureDto.fromView(view);
    expect(dto.meetingTime).toBe('07:00');
    expect(dto.seatsTaken).toBe(4);
    expect(dto.seatsLeft).toBe(4);
  });

  it('never shows negative seats', () => {
    expect(DepartureDto.fromView({ ...view, seatsTaken: 10 }).seatsLeft).toBe(
      0,
    );
  });
});

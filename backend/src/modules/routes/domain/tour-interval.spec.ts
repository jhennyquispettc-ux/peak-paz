import type { Itinerary } from './itinerary.js';
import { tourInterval } from './tour-interval.js';

function itineraryWith(
  days: { dayNumber: number; walkingMinutes: number }[],
): Itinerary {
  return {
    routeId: 'route-1',
    startTime: '07:00',
    suggestedStartFrom: '06:00',
    suggestedStartTo: '08:00',
    stops: [],
    days: days.map((day) => ({
      ...day,
      startTime: '07:00',
      endTime: '00:00',
    })),
  };
}

describe('tourInterval', () => {
  const halfDay = { days: 1 };
  const threeDays = { days: 3 };

  it('ends a one day tour after its walking time', () => {
    const interval = tourInterval(
      halfDay,
      itineraryWith([{ dayNumber: 1, walkingMinutes: 270 }]),
      '2026-12-05',
      '07:00',
    );
    expect(interval.startsAt.toISOString()).toBe('2026-12-05T11:00:00.000Z');
    expect(interval.endsAt.toISOString()).toBe('2026-12-05T15:30:00.000Z');
  });

  it('ends a multi day tour on its last day', () => {
    const interval = tourInterval(
      threeDays,
      itineraryWith([
        { dayNumber: 1, walkingMinutes: 360 },
        { dayNumber: 2, walkingMinutes: 420 },
        { dayNumber: 3, walkingMinutes: 300 },
      ]),
      '2026-12-05',
      '07:00',
    );
    expect(interval.endsAt.toISOString()).toBe('2026-12-07T16:00:00.000Z');
  });

  it('takes the whole last day when the itinerary is incomplete', () => {
    const interval = tourInterval(
      threeDays,
      itineraryWith([{ dayNumber: 1, walkingMinutes: 360 }]),
      '2026-12-05',
      '07:00',
    );
    expect(interval.endsAt.toISOString()).toBe('2026-12-08T04:00:00.000Z');
  });
});

import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { PointOfInterest } from '../domain/route.js';
import { PointOfInterestType } from '../domain/routes.enums.js';
import type { PointOfInterestRepository } from './ports/point-of-interest.repository.js';
import { TourIntervalService } from './tour-interval.service.js';

function stop(
  stageOrder: number,
  dayNumber: number,
  minutesFromPrevious: number,
): PointOfInterest {
  return {
    type: PointOfInterestType.CAMPSITE,
    nameEs: `Parada ${stageOrder}`,
    nameEn: `Stop ${stageOrder}`,
    isItineraryStop: true,
    stageOrder,
    dayNumber,
    minutesFromPrevious,
    isOvernight: false,
  } as PointOfInterest;
}

function pointsReturning(stops: PointOfInterest[]) {
  const findItineraryStops = vi.fn(async () => stops);
  return {
    findItineraryStops,
  } as unknown as PointOfInterestRepository & {
    findItineraryStops: typeof findItineraryStops;
  };
}

const route = {
  id: 'route-1',
  days: 1,
  startTimeFrom: '06:00:00',
  startTimeTo: '08:00:00',
};

describe('TourIntervalService.forTour', () => {
  it('reads the stops with the transaction connection it receives', async () => {
    const points = pointsReturning([stop(1, 1, 0), stop(2, 1, 60)]);
    const tx: TransactionContext = {};

    await new TourIntervalService(points).forTour(
      route,
      '2026-12-10',
      '07:00',
      tx,
    );

    expect(points.findItineraryStops).toHaveBeenCalledOnce();
    expect(points.findItineraryStops).toHaveBeenCalledWith('route-1', tx);
  });

  it('reads the stops without a transaction when none is given', async () => {
    const points = pointsReturning([stop(1, 1, 0)]);

    await new TourIntervalService(points).forTour(route, '2026-12-10', '07:00');

    expect(points.findItineraryStops).toHaveBeenCalledWith(
      'route-1',
      undefined,
    );
  });

  it('ends the tour after the walking time of its last day', async () => {
    const points = pointsReturning([stop(1, 1, 0), stop(2, 1, 270)]);

    const interval = await new TourIntervalService(points).forTour(
      route,
      '2026-12-05',
      '07:00',
    );

    expect(interval.startsAt.toISOString()).toBe('2026-12-05T11:00:00.000Z');
    expect(interval.endsAt.toISOString()).toBe('2026-12-05T15:30:00.000Z');
  });
});

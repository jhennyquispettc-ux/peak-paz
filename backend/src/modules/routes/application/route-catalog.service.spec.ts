import type { TransactionContext } from '../../../common/application/unit-of-work.js';
import type { Route } from '../domain/route.js';
import { RouteNotFoundError } from '../domain/routes.errors.js';
import type { RouteRepository } from './ports/route.repository.js';
import { RouteCatalogService } from './route-catalog.service.js';
import type { TourIntervalService } from './tour-interval.service.js';

const route = {
  id: 'route-1',
  days: 1,
  startTimeFrom: '06:00:00',
  startTimeTo: '08:00:00',
} as Route;

function build(found: Route | null) {
  const findById = vi.fn(async () => found);
  const forTour = vi.fn(async () => ({
    startsAt: new Date('2026-12-10T11:00:00Z'),
    endsAt: new Date('2026-12-10T15:00:00Z'),
  }));
  const service = new RouteCatalogService(
    { findById } as unknown as RouteRepository,
    { forTour } as unknown as TourIntervalService,
  );
  return { service, findById, forTour };
}

describe('RouteCatalogService', () => {
  it('passes the transaction to both the route and the stops reads', async () => {
    const { service, findById, forTour } = build(route);
    const tx: TransactionContext = {};

    await service.tourInterval('route-1', '2026-12-10', '07:00', tx);

    expect(findById).toHaveBeenCalledWith('route-1', tx);
    expect(forTour).toHaveBeenCalledWith(route, '2026-12-10', '07:00', tx);
  });

  it('fails with route not found when the route does not exist', async () => {
    const { service } = build(null);

    await expect(
      service.tourInterval('missing', '2026-12-10', '07:00'),
    ).rejects.toThrow(RouteNotFoundError);
    await expect(service.getById('missing')).rejects.toThrow(
      RouteNotFoundError,
    );
  });

  it('returns null from findById when the route does not exist', async () => {
    const { service } = build(null);
    expect(await service.findById('missing')).toBeNull();
  });
});

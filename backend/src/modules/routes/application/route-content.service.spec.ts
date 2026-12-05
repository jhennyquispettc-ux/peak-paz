import { PointOfInterestType } from '../domain/routes.enums.js';
import {
  InvalidItineraryStopError,
  PointOfInterestNotFoundError,
  RouteNotFoundError,
  SpeciesNotFoundError,
} from '../domain/routes.errors.js';
import type { PointOfInterest, Route, Species } from '../domain/route.js';
import type { GearRecommendationRepository } from './ports/gear-recommendation.repository.js';
import type { PointOfInterestRepository } from './ports/point-of-interest.repository.js';
import type { RoutePhotoRepository } from './ports/route-photo.repository.js';
import type { RouteRepository } from './ports/route.repository.js';
import type { SpeciesRepository } from './ports/species.repository.js';
import { PublicRouteCache } from './public-route-cache.js';
import { RouteContentService } from './route-content.service.js';

const pointDraft = {
  type: PointOfInterestType.CAMPSITE,
  nameEs: 'Campamento',
  nameEn: 'Camp',
  latitude: -16.3,
  longitude: -68,
};

function build(
  options: {
    routeExists?: boolean;
    knownSpecies?: Species[];
    point?: PointOfInterest;
  } = {},
) {
  const insert = vi.fn(async (data) => ({ id: 'point-1', ...data }));
  const save = vi.fn(async (point) => point);
  const replaceSpecies = vi.fn(async () => undefined);
  const routes = {
    findById: vi.fn(async () =>
      options.routeExists === false ? null : ({ id: 'route-1' } as Route),
    ),
    replaceSpecies,
  } as unknown as RouteRepository;
  const points = {
    insert,
    save,
    findInRoute: vi.fn(async () =>
      options.point ? { ...options.point } : null,
    ),
    deleteInRoute: vi.fn(async () => false),
  } as unknown as PointOfInterestRepository;
  const species = {
    findByIds: vi.fn(async () => options.knownSpecies ?? []),
  } as unknown as SpeciesRepository;
  const cache = new PublicRouteCache({ now: () => new Date() });
  const service = new RouteContentService(
    routes,
    points,
    {} as GearRecommendationRepository,
    {} as RoutePhotoRepository,
    species,
    cache,
  );
  return { service, insert, save, replaceSpecies, cache };
}

describe('RouteContentService', () => {
  it('empties the public cache when a point is added', async () => {
    const { service, cache } = build();
    const invalidate = vi.spyOn(cache, 'invalidate');

    await service.addPoint('route-1', pointDraft);

    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('keeps the public cache when the route does not exist', async () => {
    const { service, cache } = build({ routeExists: false });
    const invalidate = vi.spyOn(cache, 'invalidate');

    await expect(service.addPoint('missing', pointDraft)).rejects.toThrow();

    expect(invalidate).not.toHaveBeenCalled();
  });

  it('adds a plain point of interest to an existing route', async () => {
    const { service, insert } = build();

    await service.addPoint('route-1', pointDraft);

    expect(insert).toHaveBeenCalledWith({ ...pointDraft, routeId: 'route-1' });
  });

  it('rejects a point for a route that does not exist', async () => {
    const { service } = build({ routeExists: false });

    await expect(service.addPoint('missing', pointDraft)).rejects.toThrow(
      RouteNotFoundError,
    );
  });

  it('rejects an itinerary stop without its itinerary data', async () => {
    const { service, insert } = build();

    await expect(
      service.addPoint('route-1', { ...pointDraft, isItineraryStop: true }),
    ).rejects.toThrow(InvalidItineraryStopError);
    expect(insert).not.toHaveBeenCalled();
  });

  it('rejects itinerary data on a point that is not a stop', async () => {
    const { service } = build({
      point: {
        ...pointDraft,
        id: 'point-1',
        routeId: 'route-1',
        isItineraryStop: false,
        stageOrder: null,
        dayNumber: null,
        minutesFromPrevious: null,
      } as unknown as PointOfInterest,
    });

    await expect(
      service.updatePoint('route-1', 'point-1', { stageOrder: 1 }),
    ).rejects.toThrow(InvalidItineraryStopError);
  });

  it('fails when the point does not belong to the route', async () => {
    const { service } = build();

    await expect(
      service.updatePoint('route-1', 'point-9', { nameEs: 'Otro' }),
    ).rejects.toThrow(PointOfInterestNotFoundError);
    await expect(service.removePoint('route-1', 'point-9')).rejects.toThrow(
      PointOfInterestNotFoundError,
    );
  });

  it('replaces the species only when every identifier exists', async () => {
    const known = [{ id: 's-1' }] as Species[];
    const { service, replaceSpecies } = build({ knownSpecies: known });

    expect(await service.setSpecies('route-1', ['s-1'])).toEqual(known);
    expect(replaceSpecies).toHaveBeenCalledWith('route-1', ['s-1']);

    await expect(service.setSpecies('route-1', ['s-1', 's-2'])).rejects.toThrow(
      SpeciesNotFoundError,
    );
  });

  it('clears the species with an empty list', async () => {
    const { service, replaceSpecies } = build();

    expect(await service.setSpecies('route-1', [])).toEqual([]);
    expect(replaceSpecies).toHaveBeenCalledWith('route-1', []);
  });
});

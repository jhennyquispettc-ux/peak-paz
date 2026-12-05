import type { Route, RouteDraft } from '../domain/route.js';
import { AutonomyLevel, Difficulty } from '../domain/routes.enums.js';
import {
  GpxFileRequiredError,
  InvalidStartWindowError,
  RouteNotFoundError,
  RouteNotReadyError,
} from '../domain/routes.errors.js';
import type { Clock } from '../../../common/application/ports/clock.port.js';
import type { PointOfInterestRepository } from './ports/point-of-interest.repository.js';
import type { RouteRepository } from './ports/route.repository.js';
import type { TrackParser } from './ports/track-parser.port.js';
import { PublicRouteCache } from './public-route-cache.js';
import { RoutesService } from './routes.service.js';
import type { WeatherService } from './weather.service.js';

const draft: RouteDraft = {
  nameEs: 'Cordillera Real',
  nameEn: 'Royal Range',
  descriptionEs: 'Descripción',
  descriptionEn: 'Description',
  difficulty: Difficulty.MODERATE,
  autonomyLevel: AutonomyLevel.GUIDE_RECOMMENDED,
  days: 2,
  distanceKm: 20,
  elevationGainM: 800,
  elevationLossM: 700,
  maxAltitudeM: 4800,
  startTimeFrom: '06:00',
  startTimeTo: '08:00',
  howToGetThereEs: 'Bus',
  howToGetThereEn: 'Bus',
  emergencyContacts: '110',
  startLatitude: -16.3,
  startLongitude: -68,
  privatePrice: 100,
  groupMinPrice: 50,
  groupMaxPeople: 8,
};

let now = Date.parse('2026-01-01T00:00:00Z');

function build(options: { stops?: number; route?: Route | null } = {}) {
  const stored: Route | null =
    options.route === undefined
      ? ({ id: 'route-1', isPublished: false, ...draft } as unknown as Route)
      : options.route;
  const insert = vi.fn(async (data) => ({ id: 'route-1', ...data }) as Route);
  const save = vi.fn(async (route: Route) => route);
  const findPage = vi.fn(async () => ({ items: [], total: 0 }));
  const findPublishedDetailBySlug = vi.fn(async () =>
    stored ? { ...stored, isPublished: true } : null,
  );
  const routes = {
    findById: vi.fn(async () => (stored ? { ...stored } : null)),
    findDetailById: vi.fn(async () => (stored ? { ...stored } : null)),
    insert,
    save,
    softDelete: vi.fn(async () => undefined),
    findPage,
    findPublishedDetailBySlug,
  } as unknown as RouteRepository;
  const points = {
    countItineraryStops: vi.fn(async () => options.stops ?? 0),
  } as unknown as PointOfInterestRepository;
  const clock: Clock = { now: () => new Date(now) };
  const cache = new PublicRouteCache(clock);
  const parse = vi.fn();
  const trackParser: TrackParser = { parse };
  const service = new RoutesService(
    routes,
    points,
    trackParser,
    {} as WeatherService,
    cache,
  );
  return {
    service,
    insert,
    save,
    parse,
    cache,
    findPage,
    findPublishedDetailBySlug,
  };
}

describe('RoutesService', () => {
  beforeEach(() => {
    now = Date.parse('2026-01-01T00:00:00Z');
  });

  it('serves the public catalog from memory until it expires', async () => {
    const { service, findPage } = build();
    const filters = { skip: 0, take: 100 };

    await service.listPublished(filters);
    await service.listPublished(filters);
    expect(findPage).toHaveBeenCalledTimes(1);

    now += 31_000;
    await service.listPublished(filters);
    expect(findPage).toHaveBeenCalledTimes(2);
  });

  it('keeps separate catalog entries for different filters', async () => {
    const { service, findPage } = build();

    await service.listPublished({ skip: 0, take: 10 });
    await service.listPublished({ skip: 10, take: 10 });

    expect(findPage).toHaveBeenCalledTimes(2);
  });

  it('reads the route detail again after an update', async () => {
    const { service, findPublishedDetailBySlug } = build();

    await service.getPublishedBySlug('cordillera-real');
    await service.getPublishedBySlug('cordillera-real');
    expect(findPublishedDetailBySlug).toHaveBeenCalledTimes(1);

    await service.update('route-1', { days: 3 });
    await service.getPublishedBySlug('cordillera-real');
    expect(findPublishedDetailBySlug).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['create', (service: RoutesService) => service.create(draft)],
    [
      'publication',
      (service: RoutesService) => service.setPublication('route-1', false),
    ],
    ['remove', (service: RoutesService) => service.remove('route-1')],
  ])('empties the public cache after %s', async (_name, write) => {
    const { service, findPage } = build();
    const filters = { skip: 0, take: 100 };
    await service.listPublished(filters);

    await write(service);
    await service.listPublished(filters);

    expect(findPage).toHaveBeenCalledTimes(2);
  });

  it('does not cache a route that was not found', async () => {
    const { service, findPublishedDetailBySlug } = build({ route: null });

    await expect(service.getPublishedBySlug('x')).rejects.toThrow(
      RouteNotFoundError,
    );
    await expect(service.getPublishedBySlug('x')).rejects.toThrow(
      RouteNotFoundError,
    );

    expect(findPublishedDetailBySlug).toHaveBeenCalledTimes(2);
  });

  it('creates an unpublished route with a slug taken from the Spanish name', async () => {
    const { service, insert } = build();

    await service.create(draft);

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'cordillera-real', isPublished: false }),
    );
  });

  it('keeps the slug supplied by the administrator', async () => {
    const { service, insert } = build();

    await service.create({ ...draft, slug: 'cr-2-dias' });

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'cr-2-dias' }),
    );
  });

  it('rejects a start window that does not open before it closes', async () => {
    const { service } = build();

    await expect(
      service.create({
        ...draft,
        startTimeFrom: '09:00',
        startTimeTo: '08:00',
      }),
    ).rejects.toThrow(InvalidStartWindowError);
    await expect(
      service.update('route-1', { startTimeFrom: '08:30' }),
    ).rejects.toThrow(InvalidStartWindowError);
  });

  it('needs two itinerary stops before publishing', async () => {
    const { service, save } = build({ stops: 1 });

    await expect(service.setPublication('route-1', true)).rejects.toThrow(
      RouteNotReadyError,
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('publishes a route with enough stops and hides it without the check', async () => {
    const { service, save } = build({ stops: 2 });

    await service.setPublication('route-1', true);
    await service.setPublication('route-1', false);

    expect(save.mock.calls.map(([route]) => route.isPublished)).toEqual([
      true,
      false,
    ]);
  });

  it('fails with route not found when the route does not exist', async () => {
    const { service } = build({ route: null });

    await expect(service.getById('x')).rejects.toThrow(RouteNotFoundError);
    await expect(service.remove('x')).rejects.toThrow(RouteNotFoundError);
  });

  it('requires a GPX file to import a track', async () => {
    const { service } = build();

    await expect(service.importTrack('route-1', undefined)).rejects.toThrow(
      GpxFileRequiredError,
    );
  });

  it('copies the track and its measurements into the route', async () => {
    const { service, save, parse } = build();
    parse.mockReturnValue({
      track: { type: 'LineString', coordinates: [] },
      summary: {
        points: 2,
        distanceKm: 12.3,
        elevationGainM: 400,
        elevationLossM: 300,
        maxAltitudeM: null,
      },
    });

    await service.importTrack('route-1', {
      originalname: 'a.gpx',
      mimetype: 'application/gpx+xml',
      size: 3,
      buffer: Buffer.from('gpx'),
    });

    const saved = save.mock.calls[0][0];
    expect(saved.distanceKm).toBe(12.3);
    expect(saved.elevationGainM).toBe(400);
    expect(saved.maxAltitudeM).toBe(4800);
  });
});

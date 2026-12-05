import { Inject, Injectable } from '@nestjs/common';
import type { Page } from '../../../common/domain/page.js';
import type { UploadedFileData } from '../../../common/types/uploaded-file.js';
import { buildItinerary, type Itinerary } from '../domain/itinerary.js';
import type {
  Route,
  RouteDraft,
  RouteFilters,
  RoutePatch,
} from '../domain/route.js';
import {
  assertCanPublish,
  assertStartWindow,
  slugify,
} from '../domain/route-rules.js';
import {
  GpxFileRequiredError,
  RouteNotFoundError,
} from '../domain/routes.errors.js';
import type { TrackSummary } from '../domain/track.js';
import type { WeatherForecast } from '../domain/weather.js';
import {
  POINT_OF_INTEREST_REPOSITORY,
  type PointOfInterestRepository,
} from './ports/point-of-interest.repository.js';
import {
  ROUTE_REPOSITORY,
  type RouteRepository,
} from './ports/route.repository.js';
import { TRACK_PARSER, type TrackParser } from './ports/track-parser.port.js';
import { WeatherService } from './weather.service.js';

@Injectable()
export class RoutesService {
  constructor(
    @Inject(ROUTE_REPOSITORY) private readonly routes: RouteRepository,
    @Inject(POINT_OF_INTEREST_REPOSITORY)
    private readonly points: PointOfInterestRepository,
    @Inject(TRACK_PARSER) private readonly trackParser: TrackParser,
    private readonly weather: WeatherService,
  ) {}

  listPublished(
    filters: Omit<RouteFilters, 'isPublished'>,
  ): Promise<Page<Route>> {
    return this.routes.findPage({ ...filters, isPublished: true });
  }

  listAll(filters: RouteFilters): Promise<Page<Route>> {
    return this.routes.findPage(filters);
  }

  async getPublishedBySlug(slug: string): Promise<Route> {
    const route = await this.routes.findPublishedDetailBySlug(slug);
    if (!route) throw new RouteNotFoundError();
    return route;
  }

  getById(id: string): Promise<Route> {
    return this.findDetailOrFail(id);
  }

  async buildItinerary(slug: string, startTime?: string): Promise<Itinerary> {
    const route = await this.findPublishedOrFail(slug);
    const points = await this.points.findItineraryStops(route.id);
    return buildItinerary(route, points, startTime);
  }

  async getWeather(slug: string): Promise<WeatherForecast> {
    return this.weather.forecast(await this.findPublishedOrFail(slug));
  }

  async create(draft: RouteDraft): Promise<Route> {
    assertStartWindow(draft.startTimeFrom, draft.startTimeTo);
    const saved = await this.routes.insert({
      ...draft,
      slug: draft.slug ?? slugify(draft.nameEs),
      isPublished: false,
    });
    return this.findDetailOrFail(saved.id);
  }

  async update(id: string, patch: RoutePatch): Promise<Route> {
    const route = await this.findOrFail(id);
    Object.assign(route, patch);
    assertStartWindow(route.startTimeFrom, route.startTimeTo);
    await this.routes.save(route);
    return this.findDetailOrFail(id);
  }

  async setPublication(id: string, isPublished: boolean): Promise<Route> {
    const route = await this.findOrFail(id);
    if (isPublished) {
      assertCanPublish(await this.points.countItineraryStops(id));
    }
    route.isPublished = isPublished;
    await this.routes.save(route);
    return this.findDetailOrFail(id);
  }

  async remove(id: string): Promise<void> {
    await this.findOrFail(id);
    await this.routes.softDelete(id);
  }

  async importTrack(
    id: string,
    file: UploadedFileData | undefined,
  ): Promise<TrackSummary> {
    if (!file?.buffer?.length) throw new GpxFileRequiredError();
    const route = await this.findOrFail(id);
    const { track, summary } = this.trackParser.parse(file.buffer);

    route.track = track;
    route.distanceKm = summary.distanceKm;
    route.elevationGainM = summary.elevationGainM;
    route.elevationLossM = summary.elevationLossM;
    if (summary.maxAltitudeM !== null)
      route.maxAltitudeM = summary.maxAltitudeM;
    await this.routes.save(route);

    return summary;
  }

  private async findOrFail(id: string): Promise<Route> {
    const route = await this.routes.findById(id);
    if (!route) throw new RouteNotFoundError();
    return route;
  }

  private async findDetailOrFail(id: string): Promise<Route> {
    const route = await this.routes.findDetailById(id);
    if (!route) throw new RouteNotFoundError();
    return route;
  }

  private async findPublishedOrFail(slug: string): Promise<Route> {
    const route = await this.routes.findPublishedBySlug(slug);
    if (!route) throw new RouteNotFoundError();
    return route;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import type {
  GearRecommendation,
  GearRecommendationDraft,
  GearRecommendationPatch,
  PointOfInterest,
  PointOfInterestDraft,
  PointOfInterestPatch,
  RoutePhoto,
  RoutePhotoDraft,
  Species,
} from '../domain/route.js';
import { assertItineraryFields } from '../domain/route-rules.js';
import {
  GearRecommendationNotFoundError,
  PointOfInterestNotFoundError,
  RouteNotFoundError,
  RoutePhotoNotFoundError,
  SpeciesNotFoundError,
} from '../domain/routes.errors.js';
import {
  GEAR_RECOMMENDATION_REPOSITORY,
  type GearRecommendationRepository,
} from './ports/gear-recommendation.repository.js';
import {
  POINT_OF_INTEREST_REPOSITORY,
  type PointOfInterestRepository,
} from './ports/point-of-interest.repository.js';
import {
  ROUTE_PHOTO_REPOSITORY,
  type RoutePhotoRepository,
} from './ports/route-photo.repository.js';
import {
  ROUTE_REPOSITORY,
  type RouteRepository,
} from './ports/route.repository.js';
import { PublicRouteCache } from './public-route-cache.js';
import {
  SPECIES_REPOSITORY,
  type SpeciesRepository,
} from './ports/species.repository.js';

@Injectable()
export class RouteContentService {
  constructor(
    @Inject(ROUTE_REPOSITORY) private readonly routes: RouteRepository,
    @Inject(POINT_OF_INTEREST_REPOSITORY)
    private readonly points: PointOfInterestRepository,
    @Inject(GEAR_RECOMMENDATION_REPOSITORY)
    private readonly gear: GearRecommendationRepository,
    @Inject(ROUTE_PHOTO_REPOSITORY)
    private readonly photos: RoutePhotoRepository,
    @Inject(SPECIES_REPOSITORY) private readonly species: SpeciesRepository,
    private readonly cache: PublicRouteCache,
  ) {}

  async addPoint(
    routeId: string,
    draft: PointOfInterestDraft,
  ): Promise<PointOfInterest> {
    await this.assertRouteExists(routeId);
    const data = { ...draft, routeId };
    assertItineraryFields(data);
    const saved = await this.points.insert(data);
    this.cache.invalidate();
    return saved;
  }

  async updatePoint(
    routeId: string,
    pointId: string,
    patch: PointOfInterestPatch,
  ): Promise<PointOfInterest> {
    const point = await this.points.findInRoute(routeId, pointId);
    if (!point) throw new PointOfInterestNotFoundError();
    Object.assign(point, patch);
    assertItineraryFields(point);
    const saved = await this.points.save(point);
    this.cache.invalidate();
    return saved;
  }

  async removePoint(routeId: string, pointId: string): Promise<void> {
    if (!(await this.points.deleteInRoute(routeId, pointId))) {
      throw new PointOfInterestNotFoundError();
    }
    this.cache.invalidate();
  }

  async addGear(
    routeId: string,
    draft: GearRecommendationDraft,
  ): Promise<GearRecommendation> {
    await this.assertRouteExists(routeId);
    const saved = await this.gear.insert({ ...draft, routeId });
    this.cache.invalidate();
    return saved;
  }

  async updateGear(
    routeId: string,
    gearId: string,
    patch: GearRecommendationPatch,
  ): Promise<GearRecommendation> {
    const gear = await this.gear.findInRoute(routeId, gearId);
    if (!gear) throw new GearRecommendationNotFoundError();
    Object.assign(gear, patch);
    const saved = await this.gear.save(gear);
    this.cache.invalidate();
    return saved;
  }

  async removeGear(routeId: string, gearId: string): Promise<void> {
    if (!(await this.gear.deleteInRoute(routeId, gearId))) {
      throw new GearRecommendationNotFoundError();
    }
    this.cache.invalidate();
  }

  async addPhoto(routeId: string, draft: RoutePhotoDraft): Promise<RoutePhoto> {
    await this.assertRouteExists(routeId);
    const saved = await this.photos.insert({ ...draft, routeId });
    this.cache.invalidate();
    return saved;
  }

  async removePhoto(routeId: string, photoId: string): Promise<void> {
    if (!(await this.photos.deleteInRoute(routeId, photoId))) {
      throw new RoutePhotoNotFoundError();
    }
    this.cache.invalidate();
  }

  async setSpecies(routeId: string, speciesIds: string[]): Promise<Species[]> {
    await this.assertRouteExists(routeId);

    const species =
      speciesIds.length > 0 ? await this.species.findByIds(speciesIds) : [];
    if (species.length !== speciesIds.length) {
      throw new SpeciesNotFoundError();
    }

    await this.routes.replaceSpecies(
      routeId,
      species.map((item) => item.id),
    );
    this.cache.invalidate();
    return species;
  }

  private async assertRouteExists(routeId: string): Promise<void> {
    if (!(await this.routes.findById(routeId))) {
      throw new RouteNotFoundError();
    }
  }
}

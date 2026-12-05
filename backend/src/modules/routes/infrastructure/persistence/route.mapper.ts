import { omit } from '../../../../common/infrastructure/omit.js';
import type {
  GearRecommendation,
  PointOfInterest,
  Route,
  RoutePhoto,
  Species,
} from '../../domain/route.js';
import { GearRecommendation as GearRecommendationOrm } from './gear-recommendation.entity.js';
import { PointOfInterest as PointOfInterestOrm } from './point-of-interest.entity.js';
import { RoutePhoto as RoutePhotoOrm } from './route-photo.entity.js';
import { Route as RouteOrm } from './route.entity.js';
import { Species as SpeciesOrm } from './species.entity.js';

const ROUTE_RELATIONS = [
  'pointsOfInterest',
  'gearRecommendations',
  'photos',
  'species',
] as const;

export function toDomainPoint(orm: PointOfInterestOrm): PointOfInterest {
  return omit(orm, ['route']);
}

export function toDomainGear(orm: GearRecommendationOrm): GearRecommendation {
  return omit(orm, ['route']);
}

export function toDomainPhoto(orm: RoutePhotoOrm): RoutePhoto {
  return omit(orm, ['route']);
}

export function toDomainSpecies(orm: SpeciesOrm): Species {
  return omit(orm, []);
}

export function toDomainRoute(orm: RouteOrm): Route {
  const route: Route = omit(orm, ROUTE_RELATIONS);
  if (orm.pointsOfInterest) {
    route.pointsOfInterest = orm.pointsOfInterest.map(toDomainPoint);
  }
  if (orm.gearRecommendations) {
    route.gearRecommendations = orm.gearRecommendations.map(toDomainGear);
  }
  if (orm.photos) route.photos = orm.photos.map(toDomainPhoto);
  if (orm.species) route.species = orm.species.map(toDomainSpecies);
  return route;
}

export function toOrmRoute(route: Partial<Route>): RouteOrm {
  return Object.assign(new RouteOrm(), omit(route as Route, ROUTE_RELATIONS));
}

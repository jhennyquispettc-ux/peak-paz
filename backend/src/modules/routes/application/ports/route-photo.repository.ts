import type { NewRoutePhoto, RoutePhoto } from '../../domain/route.js';

export interface RoutePhotoRepository {
  insert(data: NewRoutePhoto): Promise<RoutePhoto>;
  deleteInRoute(routeId: string, photoId: string): Promise<boolean>;
}

export const ROUTE_PHOTO_REPOSITORY = Symbol('ROUTE_PHOTO_REPOSITORY');
